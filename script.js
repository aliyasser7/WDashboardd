const API_KEY = "dd33481382cdde6311febfcb7e6339f4";

const placeholderData = {
  city: "San Francisco",
  temperatureC: 18,
  condition: "Cloudy",
  icon: "☁️"
};

function formatTemp(value) {
  return `${Math.round(value)}°C`;
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function getIconEmoji(code) {
  if (!code) return "";
  const base = code.slice(0, 2);
  switch (base) {
    case "01": return "☀️";
    case "02": return "🌤️";
    case "03":
    case "04": return "☁️";
    case "09":
    case "10": return "🌧️";
    case "11": return "⛈️";
    case "13": return "❄️";
    case "50": return "🌫️";
    default: return "🌈";
  }
}

function createCurrentWeatherHTML(data) {
  const { city, temperatureC, condition, icon, iconUrl } = data;
  return `
    <div class="weather-info">
      <div class="weather-left">
        <div class="city-name">${city}</div>
        <div class="weather-condition">${condition}</div>
      </div>
      <div class="weather-right">
        <div class="temperature">${formatTemp(temperatureC)}</div>
        <div class="weather-icon">${iconUrl ? `<img src="${iconUrl}" alt="">` : `<span>${icon || ""}</span>`}</div>
      </div>
    </div>
  `;
}

function createForecastHTML(item) {
  const iconImg = item.iconUrl ? `<img src="${item.iconUrl}" alt="" style="width: 24px; height: 24px;">` : "";
  const iconEmoji = item.icon && !item.iconUrl ? `<span>${item.icon}</span>` : "";
  return `
    <div class="forecast-item">
      <div class="forecast-date">${formatDate(item.date)}</div>
      <div class="forecast-temps">
        <span class="temp-max">${formatTemp(item.maxC)}</span>
        <span class="temp-min">${formatTemp(item.minC)}</span>
      </div>
      <div class="weather-icon">${iconImg || iconEmoji}</div>
    </div>
  `;
}

function renderCurrentWeather(container, data) {
  if (!container) return;
  container.innerHTML = createCurrentWeatherHTML(data);
}

function renderForecast(container, forecastList) {
  if (!container) return;
  container.innerHTML = forecastList.map(createForecastHTML).join("");
}

async function fetchWeather(city) {
  if (!city) throw new Error("Please enter a city name.");
  const params = new URLSearchParams({ q: city, appid: API_KEY, units: "metric" });
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?${params.toString()}`;
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?${params.toString()}`;

  const [currentRes, forecastRes] = await Promise.all([
    fetch(currentUrl),
    fetch(forecastUrl)
  ]);

  if (!currentRes.ok) {
    const err = await currentRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to fetch current weather");
  }
  if (!forecastRes.ok) {
    const err = await forecastRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to fetch forecast");
  }

  const currentJson = await currentRes.json();
  const forecastJson = await forecastRes.json();
  return { currentJson, forecastJson };
}

async function fetchWeatherByCoords(lat, lon) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon), appid: API_KEY, units: "metric" });
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?${params.toString()}`;
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?${params.toString()}`;

  const [currentRes, forecastRes] = await Promise.all([
    fetch(currentUrl),
    fetch(forecastUrl)
  ]);

  if (!currentRes.ok) {
    const err = await currentRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to fetch current weather");
  }
  if (!forecastRes.ok) {
    const err = await forecastRes.json().catch(() => ({}));
    throw new Error(err.message || "Failed to fetch forecast");
  }

  const currentJson = await currentRes.json();
  const forecastJson = await forecastRes.json();
  return { currentJson, forecastJson };
}

function mapCurrent(json) {
  return {
    city: `${json.name}, ${json.sys?.country ?? ""}`.trim().replace(/,$/, ""),
    temperatureC: json.main?.temp,
    condition: json.weather?.[0]?.description ? capitalize(json.weather[0].description) : "",
    icon: json.weather?.[0]?.icon ? getIconEmoji(json.weather[0].icon) : "",
    iconUrl: json.weather?.[0]?.icon ? `https://openweathermap.org/img/wn/${json.weather[0].icon}@2x.png` : ""
  };
}

function mapForecast(json) {
  const byDay = new Map();
  for (const entry of json.list || []) {
    const date = new Date(entry.dt * 1000);
    const dayKey = date.toISOString().slice(0, 10);
    const tempMin = entry.main?.temp_min;
    const tempMax = entry.main?.temp_max;
    const icon = entry.weather?.[0]?.icon;
    if (!byDay.has(dayKey)) {
      byDay.set(dayKey, { date: dayKey, minC: tempMin, maxC: tempMax, icons: new Set(icon ? [icon] : []) });
    } else {
      const rec = byDay.get(dayKey);
      rec.minC = Math.min(rec.minC, tempMin);
      rec.maxC = Math.max(rec.maxC, tempMax);
      if (icon) rec.icons.add(icon);
    }
  }
  
  const todayKey = new Date().toISOString().slice(0, 10);
  const days = Array.from(byDay.values())
    .filter(d => d.date >= todayKey)
    .slice(0, 3)
    .map(d => ({
      date: d.date,
      minC: Math.round(d.minC),
      maxC: Math.round(d.maxC),
      iconCode: preferDaytimeIcon([...d.icons])
    }));
    
  return days.map(d => ({
    ...d,
    iconUrl: d.iconCode ? `https://openweathermap.org/img/wn/${d.iconCode}@2x.png` : "",
    icon: d.iconCode ? getIconEmoji(d.iconCode) : ""
  }));
}

function preferDaytimeIcon(icons) {
  const day = icons.find(ic => ic.endsWith("d"));
  return day || icons[0] || "";
}

function capitalize(str) {
  return String(str).replace(/\b\w/g, c => c.toUpperCase());
}

function setLoading(isLoading) {
  const loading = document.querySelector(".loading");
  if (!loading) return;
  loading.hidden = !isLoading;
}

function setFormDisabled(isDisabled) {
  const input = document.getElementById("search-input");
  const buttons = document.querySelectorAll("button");
  if (input) input.disabled = isDisabled;
  buttons.forEach(btn => btn.disabled = isDisabled);
}

function showError(message) {
  const container = document.getElementById("current-weather");
  if (!container) return;
  container.innerHTML = `<div class="error">${message}</div>`;
}

document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("current-weather");
  const forecastContainer = document.getElementById("forecast-grid");
  const form = document.querySelector(".search-form");
  const input = document.getElementById("search-input");
  const locationBtn = document.getElementById("location-btn");

  renderCurrentWeather(container, placeholderData);
  renderForecast(forecastContainer, []);

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const city = input?.value?.trim();
    try {
      setLoading(true);
      setFormDisabled(true);
      const { currentJson, forecastJson } = await fetchWeather(city);
      renderCurrentWeather(container, mapCurrent(currentJson));
      renderForecast(forecastContainer, mapForecast(forecastJson));
      if (city) localStorage.setItem("last_city", city);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      showError(msg);
      renderForecast(forecastContainer, []);
    } finally {
      setLoading(false);
      setFormDisabled(false);
    }
  });

  locationBtn?.addEventListener("click", async () => {
    if (!navigator.geolocation) {
      showError("Geolocation is not supported by this browser.");
      return;
    }

    setLoading(true);
    setFormDisabled(true);

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 600000
        });
      });

      const { latitude, longitude } = position.coords;
      const { currentJson, forecastJson } = await fetchWeatherByCoords(latitude, longitude);
      const mapped = mapCurrent(currentJson);
      renderCurrentWeather(container, mapped);
      renderForecast(forecastContainer, mapForecast(forecastJson));
      if (input && mapped.city) input.value = mapped.city;
      if (mapped.city) localStorage.setItem("last_city", mapped.city);

    } catch (err) {
      let errorMsg = "Failed to get your location.";
      if (err.code === 1) {
        errorMsg = "Location access denied. Please allow location access or search for a city.";
      } else if (err.code === 2) {
        errorMsg = "Location unavailable. Please try searching for a city.";
      } else if (err.code === 3) {
        errorMsg = "Location request timed out. Please try again or search for a city.";
      }
      showError(errorMsg);
    } finally {
      setLoading(false);
      setFormDisabled(false);
    }
  });

  async function initWeather() {
    setLoading(true);
    setFormDisabled(true);

    try {
      const lastCity = localStorage.getItem("last_city");
      if (lastCity) {
        const { currentJson, forecastJson } = await fetchWeather(lastCity);
        renderCurrentWeather(container, mapCurrent(currentJson));
        renderForecast(forecastContainer, mapForecast(forecastJson));
        if (input) input.value = lastCity;
        return;
      }

      const { currentJson, forecastJson } = await fetchWeather("Cairo");
      renderCurrentWeather(container, mapCurrent(currentJson));
      renderForecast(forecastContainer, mapForecast(forecastJson));
      if (input) input.value = "Cairo";
      localStorage.setItem("last_city", "Cairo");

    } catch (err) {
      showError("Failed to load weather data. Please try searching for a city.");
    } finally {
      setLoading(false);
      setFormDisabled(false);
    }
  }

  initWeather();
});