'use client';

import React, { useSyncExternalStore } from 'react';

const subscribeNoop = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
}

export function LocalDateText({
  value,
  mode = 'datetime',
}: {
  value: string | Date;
  mode?: 'date' | 'datetime';
}) {
  const hydrated = useIsHydrated();
  const date = typeof value === 'string' ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    return <span>—</span>;
  }

  const options: Intl.DateTimeFormatOptions =
    mode === 'date'
      ? { day: '2-digit', month: '2-digit', year: 'numeric' }
      : {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        };

  // During SSR & initial hydration, force UTC so server and browser match byte-for-byte.
  // After mount, render in the user's browser timezone.
  const formatted = new Intl.DateTimeFormat(
    'ru-RU',
    hydrated ? options : { ...options, timeZone: 'UTC' }
  ).format(date);

  return <time dateTime={date.toISOString()}>{formatted}</time>;
}
