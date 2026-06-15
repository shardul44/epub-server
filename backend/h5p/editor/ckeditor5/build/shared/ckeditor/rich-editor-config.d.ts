/**
 * Single source of truth for CKEditor 5 rich toolbar (text blocks, H5P fields, panels).
 * Consumed by: frontend (ESM), ckeditor5 webpack build (ESM), H5P (script + H5P_CKEDITOR_RICH_CONFIG_FACTORY).
 */
export const FONT_FAMILY_OPTIONS: string[];
export const FONT_SIZE_OPTIONS: number[];
export const RICH_CKEDITOR_TOOLBAR_ITEMS: string[];
export const RICH_CKEDITOR_IMAGE_TOOLBAR: string[];
export const RICH_CKEDITOR_TABLE_CONTENT_TOOLBAR: string[];
/**
 * @param {{ placeholder?: string, overrides?: Record<string, unknown> }} [options]
 * @returns {Record<string, unknown>}
 */
export function getRichCkEditorConfig(options?: {
    placeholder?: string | undefined;
    overrides?: Record<string, unknown> | undefined;
} | undefined): Record<string, unknown>;
/**
 * @param {{ placeholder?: string, overrides?: Record<string, unknown> }} [options]
 * @returns {Record<string, unknown>}
 */
export function getTextBlockCkEditorConfig(options?: {
    placeholder?: string | undefined;
    overrides?: Record<string, unknown> | undefined;
} | undefined): Record<string, unknown>;
export { RICH_CKEDITOR_TOOLBAR_ITEMS as TEXT_BLOCK_CKEDITOR_TOOLBAR_ITEMS };
