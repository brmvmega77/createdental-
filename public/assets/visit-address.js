export function clinicAddress(lead){
  const address=(lead.address||'').trim();
  if(!/\d/.test(address)||/уточн|не указан|неизвест|несколько филиалов/i.test(address))return '';
  const moscow=(lead.tags||[]).some(tag=>tag.toLowerCase()==='москва');
  return moscow&&!/москв/i.test(address)?'Москва, '+address:address;
}

// A map viewport or the centre of a search is not an address pin.
export function linkedPoint(link){
  try{
    const url=new URL(link);
    if(!['http:','https:'].includes(url.protocol))return null;
    let coords;
    if(/^(?:www\.)?openstreetmap\.org$/.test(url.hostname))coords=[url.searchParams.get('mlat'),url.searchParams.get('mlon')];
    else if(/^(?:www\.)?yandex\.(?:ru|com)$/.test(url.hostname)){
      const pin=url.searchParams.get('whatshere[point]')||url.searchParams.get('pt')||'';
      if(pin.includes('~'))return null;
      coords=pin.split(',').slice(0,2).reverse();
    }
    if(!coords||coords.length!==2||!coords.every(n=>n&&/^-?\d+(?:\.\d+)?$/.test(n)))return null;
    const [lat,lon]=coords.map(Number);
    return Math.abs(lat)<=85.0511&&Math.abs(lon)<=180?[lat,lon]:null;
  }catch{return null;}
}

export function clinicBranches(lead){
  // Spaces distinguish separate branches from fractional house numbers such as 12/6.
  const parts=(lead.address||'').split(/\s+\/\s+|;\s*(?=[^;]*\d)/).map(s=>s.trim()).filter(Boolean);
  return parts.length>1?parts.map(address=>({...lead,address,map:''})):[lead];
}
