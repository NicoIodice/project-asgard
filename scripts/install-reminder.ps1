# Registers the practice-day reminder as a Windows scheduled task for the current user (no admin needed):
# when you log on (laptop turned on) and when you unlock it (back from sleep), it runs
# scripts/practice-reminder.mjs from this checkout, which from 18:00 starts start-server.bat (see README
# "Practice reminder"). Run it again after moving the repo. Remove the task with -Uninstall.
#   powershell -ExecutionPolicy Bypass -File scripts\install-reminder.ps1 [-Port 8600] [-FromHour 18] [-Uninstall]
param([int]$Port = 8600, [int]$FromHour = 18, [switch]$Uninstall)
$ErrorActionPreference = 'Stop'
$name = 'Thor Plan practice reminder'

if ($Uninstall) {
  Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue
  Write-Output "Removed the scheduled task '$name'."
  exit 0
}

$repo   = Split-Path $PSScriptRoot -Parent
$script = Join-Path $PSScriptRoot 'practice-reminder.mjs'
$node   = (Get-Command node -ErrorAction Stop).Source
$me     = "$env:USERDOMAIN\$env:USERNAME"

# conhost --headless runs node without a console window; start-server.bat still gets a window of its own.
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" -WorkingDirectory $repo `
  -Argument "--headless `"$node`" `"$script`" --port $Port --from $FromHour"

$logon = New-ScheduledTaskTrigger -AtLogOn -User $me
$cls = Get-CimClass -Namespace Root/Microsoft/Windows/TaskScheduler -ClassName MSFT_TaskSessionStateChangeTrigger
$unlock = New-CimInstance -CimClass $cls -ClientOnly
$unlock.StateChange = 8   # TASK_SESSION_UNLOCK
$unlock.UserId = $me

$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
$principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $name -Action $action -Trigger $logon, $unlock -Settings $settings `
  -Principal $principal -Description "From $($FromHour):00, starts the Thor Plan server ($repo) on log on / unlock." -Force | Out-Null
Write-Output "Registered '$name': $script, port $Port, from $($FromHour):00."
