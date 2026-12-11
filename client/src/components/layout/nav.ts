import { CalendarDays, Gauge, Radio, Shield, Trophy, UserRound, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
  end?: boolean;
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Overview', short: 'Home', icon: Gauge, end: true },
  { to: '/live', label: 'Live scores', short: 'Live', icon: Radio },
  { to: '/fixtures', label: 'Fixtures', short: 'Fixtures', icon: CalendarDays },
  { to: '/leagues', label: 'Leagues', short: 'Leagues', icon: Trophy },
  { to: '/teams', label: 'Teams', short: 'Teams', icon: Shield },
  { to: '/players', label: 'Players', short: 'Players', icon: UserRound },
];
