export type PolicySchema = {
  _id?: string | null;
  policy_id?: string | null;
  approved?: boolean | null;
  doc_type: string;
  title: string;
  description: string;
  status: string;
  last_action_date: string;
  effective_date: string;
  enacted_date: string;
  jurisdiction: {
    level: string;
    state: string;
    county: string;
    municipality: string;
  };
  identifiers: {
    official_num: string;
    bill_num: string;
    regulation_num: string;
  };
  source: {
    source_name: string;
    source_type: string;
    source_url: string;
  };
  data?: {
    text: string | null;
    mime: string;
  } | null;
};
