export const MONTH_AVG_WINDOW = 6;          // months with data before the current one
export const FORECAST_MIN_FILLS = 4;
export const FORECAST_MIN_SPAN_DAYS = 30;
export const FORECAST_WINDOW_DAYS = 90;
export const NEXT_FILL_LAST_N = 6;          // median of the intervals between the last 6 fills
export const ALERT_DROP = 0.12;
export const ALERT_RECENT = 2;
export const ALERT_MIN_PREV = 4;
export const ALERT_WINDOW = 10;
export const GENERIC_RATIO = 0.7;
export const FUEL_TIE = 0.02;               // |rkmAlc-rkmGas|/min(rkm) below this = empate
export const RANKING_PRICE_MONTHS = 12;
export const RESULT_BAD = -0.06;            // saved-result card: tank km/L vs previous average (v1)
export const RESULT_WARN = -0.03;
export const NEAR_STATION_M = 150;          // "Usar minha localização" recognises a station within this distance
