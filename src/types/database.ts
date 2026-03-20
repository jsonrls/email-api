export type ApiKeyRecord = {
  id: string;
  key: string;
  requests_used: number;
  requests_limit: number;
};

export type UsageLogRecord = {
  id: string;
  api_key_id: string;
  endpoint: string;
  created_at: string;
};
