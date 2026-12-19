using System.Runtime.InteropServices;

namespace Ely;

// Read one peak value from the default render endpoint. No audio capture.
sealed class OutputMeter : IDisposable
{
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class Devices {}
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDevices
    {
        void EnumAudioEndpoints(int flow,uint mask,out IntPtr devices);
        void GetDefaultAudioEndpoint(int flow,int role,out IEndpoint endpoint);
    }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IEndpoint
    {
        void Activate(ref Guid id,uint context,IntPtr options,[MarshalAs(UnmanagedType.IUnknown)]out object instance);
    }
    [ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPeak {void GetPeakValue(out float value);}
    IPeak? peak;
    long expires;
    public float Read()
    {
        try {
            if(Environment.TickCount64>=expires){
                Dispose();
                expires=Environment.TickCount64+10000;
                var devices=(IDevices)new Devices();
                try{
                    devices.GetDefaultAudioEndpoint(0,1,out var endpoint);
                    try{
                        var id=typeof(IPeak).GUID;
                        endpoint.Activate(ref id,23,IntPtr.Zero,out var instance);
                        peak=(IPeak)instance;
                    } finally {Marshal.ReleaseComObject(endpoint);}
                }finally{Marshal.ReleaseComObject(devices);}
            }
            if(peak!=null){peak.GetPeakValue(out float level);return level;}
        }catch(COMException){Dispose();}
        return 0;
    }
    public void Dispose(){
        if(peak!=null){Marshal.ReleaseComObject(peak);peak=null;}
    }
}