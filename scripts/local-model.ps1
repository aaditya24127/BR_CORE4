$ErrorActionPreference='Stop'
$folder = Join-Path $PSScriptRoot '..\.local'
[System.IO.Directory]::CreateDirectory($folder) | Out-Null
$model = Join-Path $folder 'qwen.gguf'
$expected = '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
if (!(Test-Path -LiteralPath $model)) {
  $part = Join-Path $folder 'qwen.gguf.part'
  curl.exe --fail --location --retry 2 --output $part 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf'
  if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $part).Hash -ne $expected) { throw 'Model download failed verification' }
  Rename-Item -LiteralPath $part -NewName 'qwen.gguf'
}
if ((Get-FileHash -LiteralPath $model).Hash -ne $expected) { throw 'The model does not match the expected checksum' }
Write-Output 'Local model verified.'
