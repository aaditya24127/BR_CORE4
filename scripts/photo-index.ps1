$items = [ordered]@{}
foreach($q in 'earth','galaxy','mountain','ocean','desert','agriculture','satellite','forest','clouds','aircraft','mars','jupiter','moon','coast','glacier','reef','volcano','lake','rainforest','milky way','planet','telescope','river','nebula','hurricane'){
  try{
   $response=Invoke-RestMethod "https://images-api.nasa.gov/search?q=$q&media_type=image&page_size=100"
   foreach($entry in $response.collection.items){
    $d=$entry.data[0]
    $url=($entry.links | Where-Object href -Match '^https://images-assets.nasa.gov/image/.+~small.jpg$' | Select-Object -First 1).href
    if(!$url -or $d.description -match 'copyright|©|Getty|Shutterstock|Associated Press' -or $d.title -match 'portrait|conference|briefing|crew|astronaut|administrator|official|president|logo|insignia'){continue}
    $items[$d.nasa_id]=[ordered]@{title=$d.title;tag=$q;url=$url;by="NASA $($d.center) $($d.photographer)";source="https://images.nasa.gov/details/$($d.nasa_id)"}
   }
  } catch { Write-Warning $_.Exception.Message }
  if($items.Count -gt 1250){ break }
}
$items | ConvertTo-Json -Depth 4 -Compress | Set-Content public/photos.json
$items.Count
