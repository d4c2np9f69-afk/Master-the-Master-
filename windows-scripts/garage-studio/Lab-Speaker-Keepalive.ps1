<#
 Lab-Speaker-Keepalive.ps1  (Acer, runs at logon via task "HCC Lab Speaker Keepalive")
 WHY: the lab speaker (iDeaPLAY W200, on the Acer's headphone jack by aux cable) switched itself OFF after
 ~8 h of silence on 2026-09-26 (see chime_listener.py keepalive()). Every few minutes this plays a very quiet
 tone (-55 dBFS, 0.6 s) on "Headphones (High Definition Audio Device)" so the speaker never sees a long silence.
 MEASURED 2026-11-18: the boom mic still hears -60 dBFS bursts, so the speaker passes them. Level is below
 anything you would notice over normal talk. Whether the W200 has an aux idle timer at all is NOT known; this
 is the cheap insurance. Log: HCC-Scripts\lab-speaker-keepalive.log (start, failures, hourly heartbeat).
 Tune: $IntervalSec, $Amp. Single instance (named mutex).
#>
$IntervalSec = 150; $Amp = 0.0018; $Hz = 1000; $Secs = 0.6; $Frag = 'Headphones (High Definition'
$log = Join-Path $PSScriptRoot 'lab-speaker-keepalive.log'
function L($m) { try { Add-Content -Path $log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) } catch {} }
$mx = New-Object System.Threading.Mutex($false, 'Global\HCC-Lab-Speaker-Keepalive')
if (-not $mx.WaitOne(0)) { exit 0 }
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Threading;
public class KA {
 [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct CAPS { public ushort mid, pid; public uint ver; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string name; public uint formats; public ushort ch, res; public uint sup; }
 [StructLayout(LayoutKind.Sequential)] public struct FMT { public ushort tag, ch; public uint rate, avg; public ushort align, bits, cb; }
 [StructLayout(LayoutKind.Sequential)] public struct HDR { public IntPtr data; public uint len, rec; public IntPtr user; public uint flags, loops; public IntPtr next; public IntPtr res; }
 [DllImport("winmm.dll")] static extern uint waveOutGetNumDevs();
 [DllImport("winmm.dll", CharSet=CharSet.Unicode)] static extern int waveOutGetDevCapsW(IntPtr id, ref CAPS c, int sz);
 [DllImport("winmm.dll")] static extern int waveOutOpen(out IntPtr h, IntPtr id, ref FMT f, IntPtr cb, IntPtr inst, uint flags);
 [DllImport("winmm.dll")] static extern int waveOutPrepareHeader(IntPtr h, ref HDR hd, int sz);
 [DllImport("winmm.dll")] static extern int waveOutWrite(IntPtr h, ref HDR hd, int sz);
 [DllImport("winmm.dll")] static extern int waveOutUnprepareHeader(IntPtr h, ref HDR hd, int sz);
 [DllImport("winmm.dll")] static extern int waveOutClose(IntPtr h);
 public static string Tone(string frag, double hz, double amp, double secs){
  int idx=-1; for(uint i=0;i<waveOutGetNumDevs();i++){ var c=new CAPS(); waveOutGetDevCapsW((IntPtr)i,ref c,Marshal.SizeOf(c)); if(c.name.Contains(frag)){ idx=(int)i; break; } }
  if(idx<0) return "device not found";
  int sr=44100, n=(int)(sr*secs); byte[] pcm=new byte[n*4];
  for(int i=0;i<n;i++){ double env=Math.Min(1.0,Math.Min(i,n-1-i)/(sr*0.02)); short s=(short)(Math.Sin(2*Math.PI*hz*i/sr)*amp*env*32767); pcm[i*4]=(byte)(s&255); pcm[i*4+1]=(byte)((s>>8)&255); pcm[i*4+2]=pcm[i*4]; pcm[i*4+3]=pcm[i*4+1]; }
  var f=new FMT{tag=1,ch=2,rate=(uint)sr,avg=(uint)(sr*4),align=4,bits=16,cb=0}; IntPtr h; int r=waveOutOpen(out h,(IntPtr)idx,ref f,IntPtr.Zero,IntPtr.Zero,0); if(r!=0) return "open failed "+r;
  IntPtr buf=Marshal.AllocHGlobal(pcm.Length); Marshal.Copy(pcm,0,buf,pcm.Length);
  var hd=new HDR{data=buf,len=(uint)pcm.Length}; int sz=Marshal.SizeOf(hd);
  waveOutPrepareHeader(h,ref hd,sz); r=waveOutWrite(h,ref hd,sz);
  for(int t=0;t<400 && (hd.flags & 1)==0;t++) Thread.Sleep(25);
  waveOutUnprepareHeader(h,ref hd,sz); waveOutClose(h); Marshal.FreeHGlobal(buf); return "ok"; }
}
'@
L "keepalive started: every ${IntervalSec}s, ${Hz} Hz at amp $Amp for ${Secs}s on '$Frag'"
$lastBeat = Get-Date; $fails = 0
while ($true) {
  try { $r = [KA]::Tone($Frag, $Hz, $Amp, $Secs); if ($r -ne 'ok') { $fails++; L "tone FAILED: $r (consecutive $fails)" } else { $fails = 0 } }
  catch { $fails++; L "tone EXCEPTION: $($_.Exception.Message) (consecutive $fails)" }
  if (((Get-Date) - $lastBeat).TotalMinutes -ge 60) { L "heartbeat: alive, consecutive failures $fails"; $lastBeat = Get-Date }
  Start-Sleep -Seconds $IntervalSec
}
