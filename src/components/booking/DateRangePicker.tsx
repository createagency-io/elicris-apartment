"use client";

import { useState } from "react";
import { MONTHS, WEEKDAYS_SHORT, fromIso, longDate, monthGrid } from "@/lib/dates";

type Props = {
  checkIn: string | null;
  checkOut: string | null;
  onChange: (checkIn: string | null, checkOut: string | null) => void;
  /** First selectable day (YYYY-MM-DD). */
  minDate: string;
  /** Last selectable day. */
  maxDate: string;
};

/**
 * Two-month range calendar (one month on phones). First tap = check-in,
 * second tap = check-out. Days are real <button>s, so it works with the
 * keyboard and screen readers.
 */
export function DateRangePicker({ checkIn, checkOut, onChange, minDate, maxDate }: Props) {
  const start = fromIso(checkIn ?? minDate);
  const [cursor, setCursor] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [hover, setHover] = useState<string | null>(null);

  const minMonth = fromIso(minDate);
  const maxMonth = fromIso(maxDate);
  const canPrev = cursor.y > minMonth.getFullYear() || (cursor.y === minMonth.getFullYear() && cursor.m > minMonth.getMonth());
  const canNext = cursor.y < maxMonth.getFullYear() || (cursor.y === maxMonth.getFullYear() && cursor.m < maxMonth.getMonth());
  const shift = (n: number) =>
    setCursor(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const pick = (day: string) => {
    if (!checkIn || checkOut || day <= checkIn) onChange(day, null);
    else onChange(checkIn, day);
  };

  // While choosing check-out, preview the range under the pointer.
  const rangeEnd = checkOut ?? (checkIn && hover && hover > checkIn ? hover : null);

  const months = [0, 1].map((i) => {
    const d = new Date(cursor.y, cursor.m + i, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  return (
    <div className="select-none" onMouseLeave={() => setHover(null)}>
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          disabled={!canPrev}
          aria-label="Previous month"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/15 transition hover:border-brass disabled:opacity-25"
        >
          ‹
        </button>
        <p className="eyebrow !text-ivory-dim" aria-live="polite">
          {checkIn && !checkOut ? "Now choose your check-out day" : "Choose your check-in day"}
        </p>
        <button
          type="button"
          onClick={() => shift(1)}
          disabled={!canNext}
          aria-label="Next month"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/15 transition hover:border-brass disabled:opacity-25"
        >
          ›
        </button>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        {months.map(({ y, m }, i) => (
          <div key={`${y}-${m}`} className={i === 1 ? "hidden md:block" : ""}>
            <p className="mb-3 text-center font-serif text-xl">
              {MONTHS[m]} {y}
            </p>
            <div className="grid grid-cols-7 text-center text-[0.6rem] tracking-[0.15em] text-stone uppercase">
              {WEEKDAYS_SHORT.map((w) => (
                <span key={w} className="py-2">
                  {w.slice(0, 2)}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {monthGrid(y, m).map((day, idx) => {
                if (!day) return <span key={`e${idx}`} />;
                const disabled = day < minDate || day > maxDate;
                const isStart = day === checkIn;
                const isEnd = day === rangeEnd;
                const inRange = checkIn && rangeEnd && day > checkIn && day < rangeEnd;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    onClick={() => pick(day)}
                    onMouseEnter={() => setHover(day)}
                    aria-label={longDate(day)}
                    aria-pressed={isStart || isEnd}
                    className={[
                      "relative h-11 text-sm tabular-nums transition-colors duration-200",
                      disabled ? "cursor-not-allowed text-ivory/20 line-through decoration-ivory/10" : "hover:text-brass-light",
                      inRange ? "bg-brass/15" : "",
                      isStart && rangeEnd ? "rounded-l-full bg-brass/15" : "",
                      isEnd ? "rounded-r-full bg-brass/15" : "",
                    ].join(" ")}
                  >
                    <span
                      className={`relative z-10 mx-auto flex h-11 w-11 items-center justify-center rounded-full ${
                        isStart || (isEnd && checkOut) ? "bg-brass font-medium text-espresso" : isEnd ? "border border-brass" : ""
                      }`}
                    >
                      {fromIso(day).getDate()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
