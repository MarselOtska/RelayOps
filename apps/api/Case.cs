class Case
{
    public string State { get; set; } = "held";
    public bool Online { get; set; }
    public int Version { get; set; }
    public int Deliveries { get; set; }
    public int Orders { get; set; }
    public Guid? ReplayId { get; set; }
    public List<string> Attempts { get; set; } = ["09:41:00", "09:41:05", "09:41:15"];
    public List<string> Audit { get; set; } = [];
    public Dictionary<Guid, Operation> Keys { get; set; } = new();
    public bool Apply(string action, string reason)
    {
        switch (action)
        {
            case "restore" when !Online:
                Online = true;
                Audit.Add("Operator restored the mock ERP");
                break;
            case "replays" when Online && State == "held" && reason.Length is >= 3 and <= 160:
                ReplayId = Guid.NewGuid();
                State = "queued";
                Audit.Add($"Operator queued replay · {reason}");
                break;
            case "duplicate" when State == "recovered" && Deliveries == 1:
                State = "queued";
                Audit.Add("Operator requested redelivery");
                break;
            default: return false;
        }
        Version++;
        return true;
    }
    public void Confirm(int inserted)
    {
        Deliveries++;
        Orders += inserted;
        State = "recovered";
        Audit.Add(inserted == 1 ? "ERP created ORD-1842" : "ERP suppressed duplicate ORD-1842");
        Version++;
    }
}
