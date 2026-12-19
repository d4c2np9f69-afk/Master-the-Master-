<#
  Sync-iCloudMirrors.ps1
  ----------------------
  2026-09-18: all five iCloud mirrors were found EXACTLY 33 days stale. They had been
  mirrored once on 08-16 and never again. This script was written to fix that, with its own
  list of 6 files.

  2026-12-12: it had drifted the same way one level out. Nothing ran it, and its list
  missed the other copy sets: HCC-Archive\DOCS\ (the family's copy), the HCC-PROJECT
  handoff package and OpenClaw-HCC\hcc-context. 87 copies had drifted, 26-88 days
  behind.

  It is now a thin wrapper. The ONE list of every copy lives in
  scripts\lib\mirror-pairs.js. The copying is done by scripts\sync-mirrors.js, one-way and
  only when the copy is provably older. scripts\mirror-drift-gate-test.js fails the gate by
  name on any drifted copy.

  THE RULE THIS ENFORCES (unchanged):
    The source is the ONLY writable home. Copies get a one-way refresh.
  -WhatIf = node scripts\sync-mirrors.js --dry-run
#>
[CmdletBinding(SupportsShouldProcess)]
param()
$repo = 'C:\Users\jeffl\Documents\GitHub\master-the-master-'
$args2 = @("$repo\scripts\sync-mirrors.js")
if ($WhatIfPreference) { $args2 += '--dry-run' }
& node @args2
exit $LASTEXITCODE
