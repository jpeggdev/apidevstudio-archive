import { invoke } from './invoke';

export interface ErrorReportMetadata {
  id: string;
  error_type: string;
  message: string;
  created_at: string;
  submitted_at: string | null;
}

export interface JavaScriptError {
  message: string;
  stack?: string | null;
  component_stack?: string | null;
  url?: string | null;
  line?: number | null;
  column?: number | null;
  timestamp: string;
}

export const errorCommands = {
  list: () =>
    invoke<ErrorReportMetadata[]>('list_error_reports'),

  getContent: (id: string, format: string) =>
    invoke<string>('get_error_report_content', { id, format }),

  delete: (id: string) =>
    invoke<void>('delete_error_report', { id }),

  deleteAll: () =>
    invoke<number>('delete_all_error_reports'),

  markSubmitted: (id: string, submittedAt: string) =>
    invoke<void>('mark_error_report_submitted', { id, submittedAt }),

  reportJsError: (error: JavaScriptError) =>
    invoke<string>('report_javascript_error', { error }),
};
