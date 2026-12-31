param([switch]$VisionOnly,[switch]$ImageOnly)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '..\.local\studio'
[System.IO.Directory]::CreateDirectory($folder) | Out-Null
function Install-StudioFile([string]$Name,[string]$Url,[string]$Digest) {
  $path = Join-Path $folder $Name
  if (!(Test-Path -LiteralPath $path)) {
    for ($attempt = 0; $attempt -lt 5; $attempt++) {
      curl.exe --fail --location --silent --show-error --connect-timeout 30 --speed-limit 8192 --speed-time 90 --continue-at - --output "$path.part" $Url
      if ($LASTEXITCODE -eq 0) { break }
      Start-Sleep -Seconds 3
    }
    if (!(Test-Path -LiteralPath "$path.part") -or (Get-FileHash -LiteralPath "$path.part").Hash -ne $Digest) { throw "Could not verify $Name" }
    Rename-Item -LiteralPath "$path.part" -NewName $Name
  } elseif ((Get-FileHash -LiteralPath $path).Hash -ne $Digest) { throw "$Name did not match its published digest." }
  Write-Output "$Name verified"
  if ($Name.EndsWith('.zip')) {Expand-Archive -LiteralPath $path -DestinationPath (Join-Path $folder $Name.Replace('.zip','')) -Force}
}
if (!$VisionOnly){
  Install-StudioFile 'diffusion.zip' 'https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-win-vulkan-x64.zip' '8deed846e8ca3d3aff009f64bbde37b23719b9484e8fd091382640bfecce694a'
  Install-StudioFile 'studio.safetensors' 'https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5/resolve/451f4fe16113bff5a5d2269ed5ad43b0592e9a14/v1-5-pruned-emaonly.safetensors' '6ce0161689b3853acaa03779ec93eafe75a02f4ced659bee03f50797806fa2fa'
}
if (!$ImageOnly) {
  Install-StudioFile 'vision.zip' 'https://github.com/ggml-org/llama.cpp/releases/download/b13805/llama-b13805-bin-win-vulkan-x64.zip' 'e1a5108f431c6aa7547f0b26a6470044854f774dbb8fc7f61ae4b87241736241'
  $gpu = & (Join-Path $folder 'vision\llama-mtmd-cli.exe') --list-devices 2>&1 | Select-String 'Vulkan(\d+): NVIDIA' | Select-Object -First 1
  if ($gpu) { Set-Content -LiteralPath (Join-Path $folder 'device.txt') -Value $gpu.Matches[0].Groups[1].Value -Encoding ascii }
  $base = 'https://huggingface.co/unsloth/Qwen3-VL-2B-Instruct-GGUF/resolve/8dcb98e52a1d1d02dce9249e5ab15bae8121c666'
  Install-StudioFile 'vision.gguf' "$base/Qwen3-VL-2B-Instruct-Q4_K_M.gguf" '858fcf2a39dc73b26dd86592cb0a5f949b59d1edb365d1dea98e46b02e955e56'
  Install-StudioFile 'mmproj.gguf' "$base/mmproj-F16.gguf" 'cd5a851d3928697fa1bd76d459d2cc409b6cf40c9d9682b2f5c8e7c6a9f9630f'
}
