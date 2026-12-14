import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun,
  Moon, Snowflake, Sun,
} from "lucide-react";

const conditionIcons = {
  Clouds: Cloud,
  Fog: CloudFog,
  Mist: CloudFog,
  Haze: CloudFog,
  Rain: CloudRain,
  Drizzle: CloudDrizzle,
  Thunderstorm: CloudLightning,
  Snow: Snowflake,
};

export default function ConditionIcon({ weather, compact = false }) {
  const { weather_main: condition, weather_icon: code } = weather;
  const night = code?.endsWith("n");
  let Icon = conditionIcons[condition];
  if (condition === "Clear") Icon = night ? Moon : Sun;
  if (condition === "Clouds" && code?.startsWith("02")) Icon = night ? CloudMoon : CloudSun;

  if (!Icon) {
    return code && (
      <img src={`https://openweathermap.org/img/wn/${code}@2x.png`} alt="" className={`weather-icon ${compact ? "h-9 w-9" : "h-16 w-16"}`} />
    );
  }

  const size = compact ? "h-9 w-9" : "h-10 w-10 min-[390px]:h-12 min-[390px]:w-12 sm:h-20 sm:w-20";
  const warm = condition === "Thunderstorm" || (condition === "Clear" && !night);
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.5}
      className={`${size} shrink-0 ${warm ? "text-weather-sun" : "text-accent"}`}
    />
  );
}
