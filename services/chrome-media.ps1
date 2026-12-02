$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and
  $_.GetGenericArguments().Length -eq 1 -and $_.GetParameters().Length -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Wait-MediaOperation($operation, [Type] $resultType) {
  $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
  return $task.GetAwaiter().GetResult()
}

function Get-MediaArtwork($thumbnail) {
  if (-not $thumbnail) { return $null }
  try {
    $streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
    $stream = Wait-MediaOperation ($thumbnail.OpenReadAsync()) $streamType
    $asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Length -eq 1
    } | Select-Object -First 1
    $inputStream = $asStream.Invoke($null, @($stream))
    try {
      $size = $inputStream.Length
      if ($size -le 0 -or $size -gt 768KB) { return $null }
      $bytes = [byte[]]::new($size)
      $offset = 0
      while ($offset -lt $size) {
        $read = $inputStream.Read($bytes, $offset, $size - $offset)
        if ($read -eq 0) { return $null }
        $offset += $read
      }
      return [Convert]::ToBase64String($bytes)
    } finally {
      $inputStream.Dispose()
    }
  } catch {
    return $null
  }
}

$manager = Wait-MediaOperation ($managerType::RequestAsync()) $managerType
$currentSession = $manager.GetCurrentSession()
$sessions = @($currentSession) + @($manager.GetSessions())
$result = $null

foreach ($session in $sessions) {
  if (-not $session) { continue }
  $source = $session.SourceAppUserModelId
  if ($source -notmatch '^(?:(?:Google[ .])?Chrome(?:$|[ .!])|.*[\\/]chrome\.exe$)') { continue }
  if ($session.GetPlaybackInfo().PlaybackStatus -ne 'Playing') { continue }
  $media = Wait-MediaOperation ($session.TryGetMediaPropertiesAsync()) $propertiesType
  if (-not $media -or [string]::IsNullOrWhiteSpace($media.Title)) { continue }
  $result = @{ status = 'playing'; title = $media.Title; artist = $media.Artist }
  $result.artwork = Get-MediaArtwork $media.Thumbnail
  break
}

if (-not $result) {
  $chrome = Get-Process -Name chrome -ErrorAction SilentlyContinue | Select-Object -First 1
  $result = @{ status = $(if ($chrome) { 'idle' } else { 'closed' }) }
}

ConvertTo-Json -InputObject $result -Compress
