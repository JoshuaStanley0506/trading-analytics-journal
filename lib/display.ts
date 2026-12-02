const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function usd(value: string) {
  // Intl accepts a decimal string, preserving its precision through formatting.
  return money.formatToParts(value as `${number}`).map(({ value: part }) => part).join("");
}

export function signedUsd(value: string) {
  return Number(value) > 0 ? `+${usd(value)}` : usd(value);
}

export function tone(value: string | number) {
  const number = Number(value);
  return number > 0 ? "gain" : number < 0 ? "loss" : "";
}

export function monthName(month: string) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T00:00:00Z`));
}
