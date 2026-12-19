export interface StreamChannel {
  id: string;
  channel: string;
  logo: string;
  url: string;
  fixtureId: string;
}

export type MatchStatusCategory = 'LIVE' | 'FT' | 'UPCOMING';

export interface MatchItem {
  id: string;
  matchKey: string;
  date: string;
  league: string;
  leagueLogo: string;
  homeTeam: string;
  awayTeam: string;
  homeLogo: string;
  awayLogo: string;
  score: string;
  statusRaw: string;
  statusCategory: MatchStatusCategory;
  homeHighlight: boolean;
  awayHighlight: boolean;
  channels: StreamChannel[];
}

export interface MatchesApiResponse {
  updatedAt: string;
  dates: string[];
  leagues: string[];
  matches: MatchItem[];
  sourceUrl: string;
}

export type ProxyMode = 'server' | 'worker' | 'direct';

export type ExternalPlayerType = 'web' | 'vlc' | 'mx' | 'potplayer';
