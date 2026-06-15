/**
 * CKEditor rich toolbar config (CJS / H5P plain script). See rich-editor-config.esm.js for Vite.
 */

const FONT_FAMILY_OPTIONS = [
  'default',
  'Arial, Helvetica, sans-serif',
  'Courier New, Courier, monospace',
  'Garamond, Baskerville, "Times New Roman", serif',
  'Georgia, serif',
  'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
  'Lucida Sans Unicode, Lucida Grande, sans-serif',
  'Tahoma, Geneva, sans-serif',
  'Times New Roman, Times, serif',
  'Trebuchet MS, Helvetica, sans-serif',
  'Verdana, Geneva, sans-serif',
];

const FONT_SIZE_OPTIONS = [10, 12, 14, 16, 18, 20, 24, 28, 32];

const RICH_CKEDITOR_TOOLBAR_ITEMS = [
  'undo',
  'redo',
  '|',
  'heading',
  'fontFamily',
  'fontSize',
  '|',
  'bold',
  'italic',
  'underline',
  'fontColor',
  'fontBackgroundColor',
  'specialCharacters',
  '|',
  'link',
  'imageUpload',
  'insertTable',
  'blockQuote',
  'mediaEmbed',
  '|',
  'bulletedList',
  'numberedList',
  '|',
  'outdent',
  'indent',
];

const RICH_CKEDITOR_IMAGE_TOOLBAR = [
  'imageTextAlternative',
  'toggleImageCaption',
  'imageStyle:inline',
  'imageStyle:block',
  'imageStyle:side',
];

const RICH_CKEDITOR_TABLE_CONTENT_TOOLBAR = [
  'toggleTableCaption',
  'tableColumn',
  'tableRow',
  'mergeTableCells',
  'tableCellProperties',
  'tableProperties',
];

function getRichCkEditorConfig(options = {}) {
  const { placeholder, overrides = {} } = options;
  return {
    placeholder: placeholder || 'Write content…',
    toolbar: {
      items: RICH_CKEDITOR_TOOLBAR_ITEMS,
      shouldNotGroupWhenFull: true,
    },
    fontFamily: {
      options: FONT_FAMILY_OPTIONS,
      supportAllValues: true,
    },
    fontSize: {
      options: ['default', ...FONT_SIZE_OPTIONS],
      supportAllValues: true,
    },
    specialCharacters: {
      order: ['Mathematical', 'Latin', 'Currency', 'Arrows', 'Text'],
    },
    image: {
      toolbar: RICH_CKEDITOR_IMAGE_TOOLBAR,
    },
    table: {
      contentToolbar: RICH_CKEDITOR_TABLE_CONTENT_TOOLBAR,
    },
    ...overrides,
  };
}

const getTextBlockCkEditorConfig = getRichCkEditorConfig;

const exportObject = {
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  RICH_CKEDITOR_TOOLBAR_ITEMS,
  TEXT_BLOCK_CKEDITOR_TOOLBAR_ITEMS: RICH_CKEDITOR_TOOLBAR_ITEMS,
  RICH_CKEDITOR_IMAGE_TOOLBAR,
  RICH_CKEDITOR_TABLE_CONTENT_TOOLBAR,
  getRichCkEditorConfig,
  getTextBlockCkEditorConfig,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = exportObject;
}

if (typeof window !== 'undefined') {
  window.H5P_CKEDITOR_RICH_CONFIG_FACTORY = getRichCkEditorConfig;
}
