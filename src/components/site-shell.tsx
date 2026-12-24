'use client';

import type { ReactNode } from 'react';
import { SiteHeader } from './site-header';

export function SiteShell({ children, accountEmail }: { children: ReactNode; accountEmail: string | null }) {
  return <><SiteHeader accountEmail={accountEmail} />{children}</>;
}
