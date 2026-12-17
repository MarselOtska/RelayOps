using Npgsql;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, WebRootPath = "../web/dist" });
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 4096);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("demo", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "-", _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 100,
            Window = TimeSpan.FromMinutes(1)
        }));
});
var db = NpgsqlDataSource.Create(Environment.GetEnvironmentVariable("RELAY_DB") ??
    "Host=/tmp;Database=relayops_demo");
await using (var setup = db.CreateCommand("""
    create table if not exists sessions (
      id uuid primary key, data jsonb not null, expires timestamptz not null);
    create index if not exists session_expiry on sessions(expires);
    create table if not exists orders (
      visitor uuid references sessions on delete cascade, business_key text,
      primary key(visitor,business_key));
    """)) await setup.ExecuteNonQueryAsync();
builder.Services.AddSingleton(db);
builder.Services.AddHostedService<Dispatcher>();
var app = builder.Build();
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["Referrer-Policy"] = "no-referrer";
    await next();
});
app.UseStaticFiles();
app.UseRateLimiter();
var api = app.MapGroup("/api/v1").RequireRateLimiting("demo");
api.MapMethods("/failures/ORD-1842/{action?}", ["GET", "POST"], async (HttpContext ctx, string? action) =>
{
    ctx.Response.Headers.CacheControl = "no-store";
    var post = ctx.Request.Method == "POST";
    if (post && (!ctx.Request.HasJsonContentType() || ctx.Request.Headers["X-Relay"] != "demo"))
        return Results.Problem(statusCode: 403);
    if (post != (action != null)) return Results.NotFound();
    var input = post ? await ctx.Request.ReadFromJsonAsync<Change>() : null;
    await using var conn = await db.OpenConnectionAsync();
    await using var tx = await conn.BeginTransactionAsync();
    Guid.TryParse(ctx.Request.Cookies["visitor"], out var id);
    await using var read = new NpgsqlCommand("select data from sessions where id=$1 and expires>now() for update", conn, tx);
    read.Parameters.AddWithValue(id);
    var raw = await read.ExecuteScalarAsync() as string;
    if (raw == null && post) return Results.Problem("Session expired. Reload to start again.", statusCode: 409);
    var state = raw == null ? new Case() : JsonSerializer.Deserialize<Case>(raw)!;
    if (raw == null)
    {
        id = Guid.NewGuid();
        ctx.Response.Cookies.Append("visitor", id.ToString(), new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Strict,
            Secure = ctx.Request.IsHttps,
            MaxAge = TimeSpan.FromHours(1)
        });
    }
    if (post)
    {
        if (input == null || !Guid.TryParse(ctx.Request.Headers["Idempotency-Key"], out var key))
            return Results.Problem("Provide an operation key.", statusCode: 400);
        if (state.Keys.TryGetValue(key, out var previous))
            return previous == new Operation(action!, input) ? Results.Ok(state) : Results.Conflict();
        if (input.ExpectedVersion != state.Version) return Results.Problem("Case changed. Refresh and retry.", statusCode: 409);
        if (action == "reset")
        {
            await using var clear = new NpgsqlCommand("delete from orders where visitor=$1", conn, tx);
            clear.Parameters.AddWithValue(id);
            await clear.ExecuteNonQueryAsync();
            state = new Case { Version = state.Version + 1 };
        }
        else if (!state.Apply(action!, input.Reason?.Trim() ?? ""))
            return Results.Problem("Check the recovery step and reason (3–160 characters).", statusCode: 422);
        state.Keys[key] = new Operation(action!, input);
    }
    if (post || raw == null) await Storage.Save(conn, tx, id, state);
    await tx.CommitAsync();
    return action == "replays" ? Results.Accepted("/api/v1/failures/ORD-1842", state) : Results.Ok(state);
});
app.MapFallbackToFile("index.html");
app.Run();

record Change(int ExpectedVersion, string? Reason);
record Operation(string Action, Change Input);
static class Storage
{
    public static async Task Save(NpgsqlConnection conn, NpgsqlTransaction tx, Guid id, Case state)
    {
        await using var cmd = new NpgsqlCommand("""
            insert into sessions values($1,$2::jsonb,now()+interval '1 hour')
            on conflict(id) do update set data=excluded.data
            """, conn, tx);
        cmd.Parameters.AddWithValue(id);
        cmd.Parameters.AddWithValue(JsonSerializer.Serialize(state));
        await cmd.ExecuteNonQueryAsync();
    }
}
class Dispatcher(NpgsqlDataSource db, ILogger<Dispatcher> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken token)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(500));
        int tick = 0;
        while (await timer.WaitForNextTickAsync(token))
        {
            try
            {
                await using var conn = await db.OpenConnectionAsync(token);
                await using var tx = await conn.BeginTransactionAsync(token);
                if (++tick % 120 == 0)
                {
                    await using var cleanup = new NpgsqlCommand("delete from sessions where expires<=now()", conn, tx);
                    await cleanup.ExecuteNonQueryAsync(token);
                }
                await using var cmd = new NpgsqlCommand("select id,data from sessions where data->>'State'='queued' and expires>now() limit 1 for update skip locked", conn, tx);
                await using var reader = await cmd.ExecuteReaderAsync(token);
                if (await reader.ReadAsync(token))
                {
                    var id = reader.GetGuid(0);
                    var state = JsonSerializer.Deserialize<Case>(reader.GetString(1))!;
                    await reader.CloseAsync();
                    await using var insert = new NpgsqlCommand("insert into orders values($1,'ORD-1842') on conflict do nothing", conn, tx);
                    insert.Parameters.AddWithValue(id);
                    state.Confirm(await insert.ExecuteNonQueryAsync(token));
                    await Storage.Save(conn, tx, id, state);
                }
                else await reader.CloseAsync();
                await tx.CommitAsync(token);
            }
            catch (NpgsqlException error) { log.LogError(error, "Dispatch unavailable"); }
        }
    }
}
