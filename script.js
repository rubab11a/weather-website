const $ = id => document.getElementById(id);
const state = { place: null, weather: null, air: null, unit: "C", windUnit: "km/h", map: null, marker: null, chart: null, suggestionTimer: null };
const weatherCodes = {
  0:["Clear sky","☀️"],1:["Mainly clear","🌤️"],2:["Partly cloudy","⛅"],3:["Overcast","☁️"],
  45:["Fog","🌫️"],48:["Rime fog","🌫️"],51:["Light drizzle","🌦️"],53:["Drizzle","🌦️"],55:["Heavy drizzle","🌧️"],
  56:["Freezing drizzle","🌧️"],57:["Freezing drizzle","🌧️"],61:["Light rain","🌦️"],63:["Rain","🌧️"],65:["Heavy rain","🌧️"],
  66:["Freezing rain","🌧️"],67:["Freezing rain","🌧️"],71:["Light snow","🌨️"],73:["Snow","❄️"],75:["Heavy snow","❄️"],
  77:["Snow grains","🌨️"],80:["Rain showers","🌦️"],81:["Rain showers","🌧️"],82:["Heavy showers","⛈️"],
  85:["Snow showers","🌨️"],86:["Heavy snow showers","❄️"],95:["Thunderstorm","⛈️"],96:["Thunderstorm with hail","⛈️"],99:["Thunderstorm with hail","⛈️"]
};
const info = code => weatherCodes[code] || ["Variable conditions","🌤️"];
const cToF = c => (c * 9 / 5) + 32;
const temp = value => Math.round(state.unit === "C" ? value : cToF(value));
const tempUnit = () => state.unit === "C" ? "°C" : "°F";
const windValue = value => Math.round(state.windUnit === "km/h" ? value : value / 1.609);
const windLabel = () => state.windUnit;
function setStatus(message, error=false){$("statusMessage").textContent=message;$("statusMessage").style.color=error?"#ffd0c9":"";}
function localTime(date, timezone, options={hour:"numeric",minute:"2-digit"}){return new Intl.DateTimeFormat("en-US",{...options,timeZone:timezone}).format(new Date(date));}
function dayLabel(date){return new Intl.DateTimeFormat("en-US",{weekday:"short",day:"numeric",month:"short"}).format(new Date(`${date}T12:00:00`));}
function uvText(value){if(value<3)return"Low";if(value<6)return"Moderate";if(value<8)return"High";if(value<11)return"Very high";return"Extreme";}
function degreesToDirection(degrees){const dirs=["N","NE","E","SE","S","SW","W","NW"];return dirs[Math.round(degrees/45)%8];}
function showLoading(button, loading){button.disabled=loading;button.innerHTML=loading?"… <span>Loading</span>":"➤ <span>Search</span>";}

async function geocodeCity(name){
  const url=`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=en&format=json`;
  const response=await fetch(url);if(!response.ok)throw new Error("City search is unavailable. Please try again.");
  const data=await response.json();if(!data.results?.length)throw new Error("We couldn't find that place. Check the spelling and try again.");
  return data.results;
}
async function getWeather(lat,lon){
  const params=new URLSearchParams({
    latitude:lat,longitude:lon,
    current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
    hourly:"temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,uv_index,visibility,dew_point_2m",
    daily:"weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum",
    timezone:"auto",forecast_days:"7"
  });
  const response=await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if(!response.ok)throw new Error("Weather data is unavailable right now. Please try again.");
  return response.json();
}
async function getAirQuality(lat,lon){
  const params=new URLSearchParams({latitude:lat,longitude:lon,current:"european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide",timezone:"auto"});
  const response=await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
  if(!response.ok)throw new Error("Air quality data unavailable");
  return response.json();
}
function renderCurrent(place,data){
  const c=data.current,[description,icon]=info(c.weather_code);
  $("cityName").textContent=place.name;$("countryName").textContent=[place.admin1,place.country].filter(Boolean).join(", ");
  $("currentTemp").textContent=temp(c.temperature_2m);$("tempUnit").textContent=tempUnit();$("currentIcon").textContent=icon;$("weatherDescription").textContent=description;
  $("humidity").textContent=`${c.relative_humidity_2m}%`;$("windSpeed").textContent=`${windValue(c.wind_speed_10m)} ${windLabel()}`;
  $("feelsLike").textContent=`${temp(c.apparent_temperature)}${tempUnit()}`;
  $("dateTime").textContent=localTime(c.time,data.timezone,{weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
  $("pressure").textContent=`${Math.round(c.pressure_msl)} hPa`;$("cloudCover").textContent=`${c.cloud_cover}%`;
  $("windDirection").textContent=degreesToDirection(c.wind_direction_10m);$("windGusts").textContent=`Gusts ${windValue(c.wind_gusts_10m)} ${windLabel()}`;
  $("footerCity").textContent=place.name;$("mapCoordinates").textContent=`${Number(place.latitude).toFixed(2)}°, ${Number(place.longitude).toFixed(2)}°`;
  const sunrise=data.daily.sunrise[0],sunset=data.daily.sunset[0];
  $("sunrise").textContent=localTime(sunrise,data.timezone);$("sunset").textContent=localTime(sunset,data.timezone);
  $("sunriseLarge").textContent=localTime(sunrise,data.timezone);$("sunsetLarge").textContent=localTime(sunset,data.timezone);
  const daylight=(new Date(sunset)-new Date(sunrise))/3600000;$("daylight").textContent=`${Math.floor(daylight)}h ${Math.round((daylight%1)*60)}m`;
  $("rainChance").textContent=`${data.daily.precipitation_probability_max[0] ?? 0}%`;
  const uv=data.daily.uv_index_max[0] ?? 0;$("uvIndex").textContent=uv.toFixed(1);$("uvLabel").textContent=uvText(uv);
  $("visibility").textContent=`${(data.hourly.visibility[0]/1000).toFixed(1)} km`;
  $("dewPoint").textContent=`${temp(data.hourly.dew_point_2m[0])}${tempUnit()}`;
}
function renderHourly(data){
  const container=$("hourlyForecast"),now=new Date(data.current.time).getTime();
  let start=data.hourly.time.findIndex(t=>new Date(t).getTime()>=now);if(start<0)start=0;
  const end=Math.min(start+24,data.hourly.time.length);
  container.innerHTML=data.hourly.time.slice(start,end).map((time,index)=>{
    const i=start+index,[desc,icon]=info(data.hourly.weather_code[i]);
    return `<div class="hour-item" title="${desc}"><div class="hour-time">${index===0?"Now":localTime(time,data.timezone)}</div><div class="hour-icon">${icon}</div><strong>${temp(data.hourly.temperature_2m[i])}${tempUnit()}</strong><small>💧 ${data.hourly.precipitation_probability[i] ?? 0}%</small></div>`;
  }).join("");
  renderChart(data,start,end);
}
function renderChart(data,start,end){
  const canvas=$("hourlyChart");if(state.chart)state.chart.destroy();
  const labels=data.hourly.time.slice(start,end).map(t=>localTime(t,data.timezone));
  const values=data.hourly.temperature_2m.slice(start,end).map(temp);
  state.chart=new Chart(canvas,{type:"line",data:{labels,datasets:[{label:`Temperature ${tempUnit()}`,data:values,borderColor:"#ffb23e",backgroundColor:"rgba(255,178,62,.16)",fill:true,tension:.38,pointRadius:2,pointHoverRadius:5,borderWidth:3}]},options:{maintainAspectRatio:false,responsive:true,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>`${ctx.parsed.y}${tempUnit()}`}}},scales:{x:{ticks:{color:"#e5eaf5",maxTicksLimit:8},grid:{display:false}},y:{ticks:{color:"#e5eaf5",callback:v=>`${v}${tempUnit()}`},grid:{color:"rgba(255,255,255,.12)"}}}}});
}
function renderDaily(data){
  $("dailyForecast").innerHTML=data.daily.time.map((date,i)=>{
    const [desc,icon]=info(data.daily.weather_code[i]);
    return `<article class="day-card"><div class="day-name">${i===0?"Today":dayLabel(date)}</div><div class="day-icon" title="${desc}">${icon}</div><div class="day-temp">${temp(data.daily.temperature_2m_max[i])}° / ${temp(data.daily.temperature_2m_min[i])}°</div><div class="day-desc">${desc}</div><div class="day-desc">☔ ${data.daily.precipitation_probability_max[i] ?? 0}%</div></article>`;
  }).join("");
}
function renderAir(air){
  const c=air.current,aqi=Math.round(c.european_aqi);let label="Good",advice="Air quality is good for outdoor activities.";
  if(aqi>20){label="Fair";advice="Air quality is acceptable for most people."}
  if(aqi>40){label="Moderate";advice="Sensitive people may prefer shorter outdoor activity."}
  if(aqi>60){label="Poor";advice="Consider reducing prolonged outdoor exertion."}
  if(aqi>80){label="Very Poor";advice="Limit outdoor exertion, especially if sensitive."}
  $("aqiValue").textContent=aqi;$("aqiLabel").textContent=label;$("aqiPill").textContent=label;$("aqiAdvice").textContent=advice;
  $("pm25").textContent=`${c.pm2_5.toFixed(1)} µg/m³`;$("pm10").textContent=`${c.pm10.toFixed(1)} µg/m³`;
  $("ozone").textContent=`${c.ozone.toFixed(1)} µg/m³`;$("no2").textContent=`${c.nitrogen_dioxide.toFixed(1)} µg/m³`;
}
function updateMap(place){
  if(!window.L)return;
  const lat=Number(place.latitude),lon=Number(place.longitude);
  if(!state.map){state.map=L.map("weatherMap").setView([lat,lon],10);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(state.map);state.marker=L.marker([lat,lon]).addTo(state.map);}
  else{state.map.setView([lat,lon],10);state.marker.setLatLng([lat,lon]);}
  state.marker.bindPopup(`<b>${place.name}</b><br>${place.country || ""}`).openPopup();
  setTimeout(()=>state.map.invalidateSize(),150);
}
function saveRecent(place){
  let recent=JSON.parse(localStorage.getItem("weatherpro-recent")||"[]");
  recent=[{name:place.name,latitude:place.latitude,longitude:place.longitude,country:place.country},...recent.filter(p=>p.name!==place.name)].slice(0,4);
  localStorage.setItem("weatherpro-recent",JSON.stringify(recent));renderRecent();
}
function renderRecent(){
  const recent=JSON.parse(localStorage.getItem("weatherpro-recent")||"[]");
  $("recentSearches").innerHTML=recent.length?`<span class="location-note">Recent:</span>${recent.map((p,i)=>`<button type="button" data-recent="${i}">${p.name}</button>`).join("")}`:"";
  $("recentSearches").querySelectorAll("button").forEach(btn=>btn.addEventListener("click",()=>{const p=recent[Number(btn.dataset.recent)];loadPlace(p);}));
}
async function loadPlace(place){
  const button=$("searchButton");showLoading(button,true);$("suggestions").classList.remove("show");setStatus(`Getting live weather for ${place.name}…`);
  try{
    const weather=await getWeather(place.latitude,place.longitude);state.place=place;state.weather=weather;
    renderCurrent(place,weather);renderHourly(weather);renderDaily(weather);updateMap(place);saveRecent(place);
    try{const air=await getAirQuality(place.latitude,place.longitude);state.air=air;renderAir(air);}catch{$("aqiLabel").textContent="Not available";$("aqiAdvice").textContent="Air quality data could not be loaded.";}
    setStatus(`Live weather updated for ${place.name}, ${place.country||"your selected location"}.`);
  }catch(error){setStatus(error.message||"Something went wrong. Please try again.",true);}
  finally{showLoading(button,false);}
}
async function searchCity(name){
  const places=await geocodeCity(name);await loadPlace(places[0]);
}
$("searchForm").addEventListener("submit",async event=>{
  event.preventDefault();const value=$("cityInput").value.trim();if(!value){setStatus("Please enter a city or place name.",true);return;}
  try{await searchCity(value);$("cityInput").value="";}catch(error){setStatus(error.message,true);}
});
$("cityInput").addEventListener("input",()=>{
  clearTimeout(state.suggestionTimer);const query=$("cityInput").value.trim();
  if(query.length<2){$("suggestions").classList.remove("show");return;}
  state.suggestionTimer=setTimeout(async()=>{
    try{const places=await geocodeCity(query);$("suggestions").innerHTML=places.map((p,i)=>`<button type="button" class="suggestion-item" data-place="${i}">📍 ${p.name}${p.admin1?", "+p.admin1:""}${p.country?", "+p.country:""}</button>`).join("");$("suggestions").classList.add("show");
      $("suggestions").querySelectorAll("button").forEach(btn=>btn.addEventListener("click",()=>{const p=places[Number(btn.dataset.place)];$("cityInput").value="";loadPlace(p);}));
    }catch{$("suggestions").classList.remove("show");}
  },300);
});
document.addEventListener("click",event=>{if(!$("searchForm").contains(event.target))$("suggestions").classList.remove("show");});
$("locationButton").addEventListener("click",()=>{
  if(!navigator.geolocation){setStatus("Your browser does not support location services.",true);return;}
  $("locationButton").disabled=true;$("locationNote").textContent="Waiting for location permission…";
  navigator.geolocation.getCurrentPosition(async position=>{
    const {latitude,longitude}=position.coords;
    const place={name:"My Current Location",country:"GPS location",latitude,longitude};
    await loadPlace(place);$("locationButton").disabled=false;$("locationNote").textContent="Using your device location";
  },error=>{
    const messages={1:"Location permission was denied. You can still search for any city.",2:"Your location could not be determined. Try city search instead.",3:"Location request timed out. Please try again."};
    setStatus(messages[error.code]||"Could not access your location.",true);$("locationButton").disabled=false;$("locationNote").textContent="Location access is optional";
  },{enableHighAccuracy:true,timeout:12000,maximumAge:300000});
});
$("unitToggle").addEventListener("click",()=>{
  state.unit=state.unit==="C"?"F":"C";state.windUnit=state.windUnit==="km/h"?"mph":"km/h";
  $("unitToggle").innerHTML=state.unit==="C"?'<span class="selected">°C</span><span>°F</span>':'<span>°C</span><span class="selected">°F</span>';
  if(state.place&&state.weather){renderCurrent(state.place,state.weather);renderHourly(state.weather);renderDaily(state.weather);}
});
$("themeToggle").addEventListener("click",()=>document.body.classList.toggle("light-mode"));
$("goodDayButton").addEventListener("click",()=>setStatus("Wishing you a wonderful day! ☀️"));
renderRecent();
const initialPlace={name:"Karachi",country:"Pakistan",latitude:24.8607,longitude:67.0011,admin1:"Sindh"};
loadPlace(initialPlace);
