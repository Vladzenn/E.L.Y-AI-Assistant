using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace Ely;

// The OS closes the last handle even if Task Manager terminates the host.
// Only enroll private workers started by this instance, never external apps.
static class WorkerLifetime {
    [StructLayout(LayoutKind.Sequential)]
    struct Limits {
        public long ProcessTime, JobTime;
        public uint Flags;
        public nuint MinWorkingSet, MaxWorkingSet;
        public uint ActiveProcesses;
        public nuint Affinity;
        public uint Priority, Scheduling;
        public ulong Reads, Writes, Other, ReadBytes, WriteBytes, OtherBytes;
        public nuint ProcessMemory, JobMemory, PeakProcess, PeakJob;
    }
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
    static extern SafeFileHandle CreateJobObject(IntPtr security, string? name);
    [DllImport("kernel32.dll")]
    static extern bool SetInformationJobObject(SafeFileHandle job,int type,ref Limits limits,int size);
    [DllImport("kernel32.dll")]
    static extern bool AssignProcessToJobObject(SafeFileHandle job,SafeProcessHandle process);
    static readonly SafeFileHandle job=CreateJobObject(IntPtr.Zero,null);
    static readonly bool enabled=Configure();
    static bool Configure(){
        var limits=new Limits{Flags=0x2000}; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        return !job.IsInvalid && SetInformationJobObject(job,9,ref limits,Marshal.SizeOf<Limits>());
    }
    public static void Track(Process process){
        try {
            if(!enabled || !AssignProcessToJobObject(job,process.SafeHandle))
                Trace.WriteLine("Worker job unavailable. Using normal shutdown cleanup.");
        } catch(InvalidOperationException) { } // Worker already exited.
    }
}
