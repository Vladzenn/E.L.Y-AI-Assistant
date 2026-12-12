using System.Runtime.InteropServices;

namespace Ely;

sealed class Dictation : NativeWindow, IDisposable
{
    const int HotKeyMessage = 0x0312;
    const uint NoRepeat = 0x4000;
    readonly Action trigger;
    int registration;
    uint key, mods;
    string shortcut = "";
    bool starting;

    [DllImport("user32.dll", SetLastError = true)]
    static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint vk);
    [DllImport("user32.dll")]
    static extern bool UnregisterHotKey(IntPtr window, int id);
    [DllImport("user32.dll")]
    static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", SetLastError = true)]
    static extern uint SendInput(uint count, Input[] input, int size);

    [StructLayout(LayoutKind.Explicit, Size = 40)]
    struct Input
    {
        [FieldOffset(0)] public uint type;
        [FieldOffset(8)] public ushort vk;
        [FieldOffset(12)] public uint flags;
    }


#if DEBUG
    public bool ReachedInput { get; private set; }
    public void TestHotKey()
    {
        var message = Message.Create(Handle, HotKeyMessage, (IntPtr)registration, IntPtr.Zero);
        WndProc(ref message);
    }
#endif

    public Dictation(Action trigger)
    {
        this.trigger = trigger;
        CreateHandle(new CreateParams { Parent = new IntPtr(-3) });
    }

    public void Bind(string value)
    {
        if (shortcut == value) return;
        if (value.Length == 0)
        {
            DisposeBinding();
            return;
        }
        var parts = value.Split('+');
        uint modifiers = string.Join("+", parts.SkipLast(1)) switch
        {
            "Ctrl+Alt" => 3,
            "Ctrl+Shift" => 6,
            "Alt+Shift" => 5,
            "Ctrl+Alt+Shift" => 7,
            _ => throw new ArgumentException("Choose a supported shortcut.")
        };
        var name = parts[^1];
        uint vk = name switch
        {
            "Space" => 0x20,
            [>= 'A' and <= 'Z' or >= '0' and <= '9'] => name[0],
            _ when name.StartsWith('F') && int.TryParse(name.AsSpan(1), out int n) && n is >= 1 and <= 11 => (uint)(0x6F + n),
            _ => throw new ArgumentException("Choose a letter, digit, Space, or F1 through F11.")
        };
        int next = registration == 1 ? 2 : 1;
        if (!RegisterHotKey(Handle, next, modifiers | NoRepeat, vk))
            throw new InvalidOperationException($"{value} is unavailable. Choose another shortcut under Settings → Voice.");
        DisposeBinding();
        registration = next;
        key = vk;
        mods = modifiers;
        shortcut = value;
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == HotKeyMessage && registration != 0 && message.WParam.ToInt32() == registration)
        {
            if (!starting) trigger();
            return;
        }
        base.WndProc(ref message);
    }

    public bool ShortcutHeld() => key != 0 && Held((int)key) && ((mods & 1) == 0 || Held(0x12)) && ((mods & 2) == 0 || Held(0x11)) && ((mods & 4) == 0 || Held(0x10));
    static bool Held(int vk) => GetAsyncKeyState(vk) < 0;
    static Input Press(Keys k, bool up = false) => new()
    {
        type = 1,
        vk = (ushort)k,
        flags = (up ? 2u : 0u) | (k == Keys.LWin ? 1u : 0u)
    };

    public async Task Start(IntPtr owner, Func<Task<bool>> focused)
    {
        if (starting) return;
        starting = true;
        try
        {
            int waits = 0;
            while (Held(0x10) || Held(0x11) || Held(0x12) || Held(0x5B) || Held(0x5C) || (key != 0 && Held((int)key)))
            {
                if (++waits > 120) throw new InvalidOperationException("Release the shortcut keys and try again.");
                await Task.Delay(25);
            }
            if (GetForegroundWindow() != owner || !await focused() || GetForegroundWindow() != owner)
                throw new InvalidOperationException("Focus the E.L.Y message box and try the microphone again.");
            Input[] keys = [Press(Keys.LWin), Press(Keys.H), Press(Keys.H, true), Press(Keys.LWin, true)];
#if DEBUG
            if (Environment.GetEnvironmentVariable("ELY_VOICE_TEST") == "1")
            {
                ReachedInput = true;
                if (Marshal.SizeOf<Input>() != 40 || keys.Length != 4) throw new InvalidOperationException("Invalid key sequence.");
                return;
            }
#endif
            if (SendInput((uint)keys.Length, keys, Marshal.SizeOf<Input>()) != keys.Length)
                throw new InvalidOperationException("Windows blocked voice typing. Click the message box and press Win + H.");
        }
        finally { starting = false; }
    }

    void DisposeBinding()
    {
        if (registration != 0) UnregisterHotKey(Handle, registration);
        registration = 0;
        shortcut = "";
        key = 0;
    }

    public void Dispose()
    {
        DisposeBinding();
        DestroyHandle();
    }
}


