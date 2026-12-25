import { extendTheme, type ThemeConfig } from "@chakra-ui/react";

/**
 * Warm Fig & Plum Editorial Design Tokens
 * Backed by CSS custom properties (:root and .dark) for instant, flash-free
 * Light and Deep Aubergine Dark modes with zero hydration mismatch.
 */
export const EDITORIAL_TOKENS = {
  colors: {
    canvas: "var(--editorial-canvas)",
    surface: "var(--editorial-surface)",
    surfaceElevated: "var(--editorial-card)",
    surfaceHover: "var(--editorial-surface-hover)",
    cardGlass: "var(--editorial-card-glass)",
    headerBg: "var(--editorial-header-bg)",
    overlayBg: "var(--editorial-overlay-bg)",
    backdrop: "var(--editorial-backdrop)",
    ink: "var(--editorial-ink)",
    inkMuted: "var(--editorial-ink-muted)",
    inkSubtle: "var(--editorial-ink-subtle)",
    accent: "var(--editorial-accent)",
    accentHover: "var(--editorial-accent-hover)",
    accentActive: "var(--editorial-accent-active)",
    accentInk: "var(--editorial-accent-ink)",
    accentSoft: "var(--editorial-accent-soft)",
    accentSoftHover: "var(--editorial-accent-soft-hover)",
    inkBtnBg: "var(--editorial-ink-btn-bg)",
    inkBtnHover: "var(--editorial-ink-btn-hover)",
    inkBtnText: "var(--editorial-ink-btn-text)",
    /** Warm Apricot Gold highlight for ratings and streaks */
    ochre: "var(--editorial-apricot)",
    ochreHover: "var(--editorial-apricot-hover)",
    ochreSoft: "var(--editorial-apricot-soft)",
    apricot: "var(--editorial-apricot)",
    apricotSoft: "var(--editorial-apricot-soft)",
    apricotSoftHover: "var(--editorial-apricot-soft-hover)",
    apricotInk: "var(--editorial-apricot-ink)",
    apricotBorder: "var(--editorial-apricot-border)",
    /** Deep Aubergine surface for Jawa AI illustration stages */
    aubergine: "var(--editorial-aubergine)",
    aubergineBorder: "var(--editorial-aubergine-border)",
    sage: "var(--editorial-sage)",
    sageSoft: "var(--editorial-sage-soft)",
    danger: "var(--editorial-danger)",
    dangerSoft: "var(--editorial-danger-soft)",
    border: "var(--editorial-border)",
    borderStrong: "var(--editorial-border-strong)",
    borderSubtle: "var(--editorial-border-subtle)",
    cardBtnBg: "var(--editorial-card-btn-bg)",
    cardBtnHover: "var(--editorial-card-btn-hover)",
    skeletonStart: "var(--editorial-skeleton-start)",
    skeletonEnd: "var(--editorial-skeleton-end)",
    mats: ["var(--editorial-mat-1)", "var(--editorial-mat-2)"] as const,
  },
  fonts: {
    display: `'Fraunces', Georgia, 'Times New Roman', serif`,
    heading: `'Fraunces', Georgia, 'Times New Roman', serif`,
    serif: `'Literata', Georgia, 'Times New Roman', serif`,
    body: `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
    mono: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`,
  },
  shadows: {
    book: "var(--editorial-shadow-book)",
    bookHover: "var(--editorial-shadow-book-hover)",
    card: "var(--editorial-shadow-card)",
    drawer: "var(--editorial-shadow-drawer)",
    shelfLedge: "var(--editorial-shadow-ledge)",
  },
} as const;

const config: ThemeConfig = {
  initialColorMode: "light",
  useSystemColorMode: false,
};

const focusRing = {
  boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
  borderColor: EDITORIAL_TOKENS.colors.accent,
  outline: "none",
};

export const editorialTheme = extendTheme({
  config,
  fonts: {
    heading: EDITORIAL_TOKENS.fonts.display,
    body: EDITORIAL_TOKENS.fonts.body,
    serif: EDITORIAL_TOKENS.fonts.serif,
    mono: EDITORIAL_TOKENS.fonts.mono,
  },
  colors: {
    paper: {
      50: "#FFFFFF",
      100: "#FAF8F9",
      200: "#F3EEF2",
      300: "#EFE9EE",
      400: "#E8E0E6",
      500: "#D7CAD4",
      600: "#B8A7B5",
      700: "#8D8291",
      800: "#6B606E",
      900: "#211A23",
    },
    ink: {
      primary: EDITORIAL_TOKENS.colors.ink,
      muted: EDITORIAL_TOKENS.colors.inkMuted,
      subtle: EDITORIAL_TOKENS.colors.inkSubtle,
    },
    fig: {
      50: "#FAF3F8",
      100: "#F2E6EF",
      200: "#E3C8DD",
      300: "#CDA0C3",
      400: "#B97AAD",
      500: "#6D3B63",
      600: "#572D4F",
      700: "#462240",
      800: "#351930",
      900: "#261C29",
    },
    apricot: {
      50: "#FDF8F4",
      100: "#FAF0E9",
      200: "#F3DDD0",
      300: "#E7C2AA",
      400: "#E0A679",
      500: "#D4956A",
      600: "#BE7F55",
      700: "#8F5630",
      800: "#6B3E21",
      900: "#4A2A16",
    },
    sage: {
      50: "#F4F8F5",
      100: "#E9F0EC",
      200: "#CEDDD4",
      300: "#ABC4B5",
      400: "#8AB59B",
      500: "#567060",
      600: "#455B4E",
      700: "#36483D",
      800: "#28362D",
      900: "#1C2620",
    },
  },
  semanticTokens: {
    colors: {
      "editorial.canvas": { default: EDITORIAL_TOKENS.colors.canvas },
      "editorial.surface": { default: EDITORIAL_TOKENS.colors.surface },
      "editorial.card": { default: EDITORIAL_TOKENS.colors.surfaceElevated },
      "editorial.ink": { default: EDITORIAL_TOKENS.colors.ink },
      "editorial.muted": { default: EDITORIAL_TOKENS.colors.inkMuted },
      "editorial.accent": { default: EDITORIAL_TOKENS.colors.accent },
      "editorial.accentHover": { default: EDITORIAL_TOKENS.colors.accentHover },
      "editorial.accentSoft": { default: EDITORIAL_TOKENS.colors.accentSoft },
      "editorial.apricot": { default: EDITORIAL_TOKENS.colors.apricot },
      "editorial.border": { default: EDITORIAL_TOKENS.colors.border },
    },
  },
  styles: {
    global: {
      "html, body": {
        bg: EDITORIAL_TOKENS.colors.canvas,
        color: EDITORIAL_TOKENS.colors.ink,
        fontFamily: EDITORIAL_TOKENS.fonts.body,
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        scrollBehavior: "smooth",
      },
      "h1, h2, h3, h4": {
        fontFamily: EDITORIAL_TOKENS.fonts.display,
        color: EDITORIAL_TOKENS.colors.ink,
        letterSpacing: "-0.02em",
      },
      "*:focus-visible": {
        outline: "none",
        boxShadow: "0 0 0 3px var(--editorial-focus-ring) !important",
      },
      "::selection": {
        bg: EDITORIAL_TOKENS.colors.accentSoft,
        color: EDITORIAL_TOKENS.colors.ink,
      },
    },
  },
  components: {
    Heading: {
      baseStyle: {
        fontFamily: EDITORIAL_TOKENS.fonts.display,
        color: EDITORIAL_TOKENS.colors.ink,
        fontWeight: 600,
        letterSpacing: "-0.02em",
      },
    },
    Input: {
      defaultProps: {
        focusBorderColor: EDITORIAL_TOKENS.colors.accent,
      },
      variants: {
        outline: {
          field: {
            bg: EDITORIAL_TOKENS.colors.surfaceElevated,
            color: EDITORIAL_TOKENS.colors.ink,
            borderColor: EDITORIAL_TOKENS.colors.border,
            _placeholder: { color: EDITORIAL_TOKENS.colors.inkSubtle },
            _hover: { borderColor: EDITORIAL_TOKENS.colors.borderStrong },
            _focusVisible: focusRing,
          },
        },
      },
    },
    NumberInput: {
      variants: {
        outline: {
          field: {
            bg: EDITORIAL_TOKENS.colors.surfaceElevated,
            color: EDITORIAL_TOKENS.colors.ink,
            borderColor: EDITORIAL_TOKENS.colors.border,
            _hover: { borderColor: EDITORIAL_TOKENS.colors.borderStrong },
            _focusVisible: focusRing,
          },
        },
      },
    },
    Textarea: {
      defaultProps: {
        focusBorderColor: EDITORIAL_TOKENS.colors.accent,
      },
      variants: {
        outline: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
          color: EDITORIAL_TOKENS.colors.ink,
          borderColor: EDITORIAL_TOKENS.colors.border,
          _placeholder: { color: EDITORIAL_TOKENS.colors.inkSubtle },
          _hover: { borderColor: EDITORIAL_TOKENS.colors.borderStrong },
          _focusVisible: focusRing,
        },
      },
    },
    Select: {
      defaultProps: {
        focusBorderColor: EDITORIAL_TOKENS.colors.accent,
      },
      variants: {
        outline: {
          field: {
            bg: EDITORIAL_TOKENS.colors.surfaceElevated,
            color: EDITORIAL_TOKENS.colors.ink,
            borderColor: EDITORIAL_TOKENS.colors.border,
            _hover: { borderColor: EDITORIAL_TOKENS.colors.borderStrong },
          },
          icon: {
            color: EDITORIAL_TOKENS.colors.inkMuted,
          },
        },
      },
    },
    Menu: {
      baseStyle: {
        list: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
          borderColor: EDITORIAL_TOKENS.colors.border,
          color: EDITORIAL_TOKENS.colors.ink,
        },
        item: {
          bg: "transparent",
          color: EDITORIAL_TOKENS.colors.ink,
          _hover: { bg: EDITORIAL_TOKENS.colors.surface },
          _focus: { bg: EDITORIAL_TOKENS.colors.surface },
        },
      },
    },
    Popover: {
      baseStyle: {
        content: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
          borderColor: EDITORIAL_TOKENS.colors.border,
          color: EDITORIAL_TOKENS.colors.ink,
        },
        arrow: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
        },
      },
    },
    Tooltip: {
      baseStyle: {
        bg: EDITORIAL_TOKENS.colors.inkBtnBg,
        color: EDITORIAL_TOKENS.colors.inkBtnText,
        borderRadius: "8px",
        fontSize: "xs",
        px: 2.5,
        py: 1,
      },
    },
    Button: {
      baseStyle: {
        fontWeight: 600,
        _focusVisible: focusRing,
      },
      variants: {
        editorial: {
          bg: EDITORIAL_TOKENS.colors.accent,
          color: EDITORIAL_TOKENS.colors.accentInk,
          borderRadius: "lg",
          transition: "all 0.18s ease",
          _hover: {
            bg: EDITORIAL_TOKENS.colors.accentHover,
            transform: "translateY(-1px)",
            _disabled: {
              bg: EDITORIAL_TOKENS.colors.accent,
              transform: "none",
            },
          },
          _active: {
            bg: EDITORIAL_TOKENS.colors.accentActive,
            transform: "translateY(0)",
          },
        },
        editorialInk: {
          bg: EDITORIAL_TOKENS.colors.inkBtnBg,
          color: EDITORIAL_TOKENS.colors.inkBtnText,
          borderRadius: "full",
          transition: "all 0.18s ease",
          _hover: {
            bg: EDITORIAL_TOKENS.colors.inkBtnHover,
            transform: "translateY(-1px)",
          },
        },
        editorialSoft: {
          bg: EDITORIAL_TOKENS.colors.accentSoft,
          color: EDITORIAL_TOKENS.colors.accent,
          borderRadius: "lg",
          _hover: {
            bg: EDITORIAL_TOKENS.colors.accentSoftHover,
          },
        },
        editorialOutline: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
          color: EDITORIAL_TOKENS.colors.ink,
          border: "1px solid",
          borderColor: EDITORIAL_TOKENS.colors.border,
          fontWeight: 500,
          borderRadius: "lg",
          _hover: {
            bg: EDITORIAL_TOKENS.colors.surface,
            borderColor: EDITORIAL_TOKENS.colors.borderStrong,
          },
        },
        editorialDanger: {
          bg: EDITORIAL_TOKENS.colors.dangerSoft,
          color: EDITORIAL_TOKENS.colors.danger,
          border: "1px solid",
          borderColor: EDITORIAL_TOKENS.colors.border,
          fontWeight: 600,
          borderRadius: "lg",
          _hover: {
            borderColor: EDITORIAL_TOKENS.colors.danger,
          },
        },
        ghost: {
          color: EDITORIAL_TOKENS.colors.ink,
          _hover: {
            bg: EDITORIAL_TOKENS.colors.surface,
          },
        },
      },
    },
    Badge: {
      variants: {
        editorial: {
          bg: EDITORIAL_TOKENS.colors.surface,
          color: EDITORIAL_TOKENS.colors.inkMuted,
          border: "1px solid",
          borderColor: EDITORIAL_TOKENS.colors.border,
          fontWeight: 500,
          textTransform: "none",
          letterSpacing: "0",
          px: 2.5,
          py: 0.5,
          borderRadius: "full",
        },
        editorialAccent: {
          bg: EDITORIAL_TOKENS.colors.accentSoft,
          color: EDITORIAL_TOKENS.colors.accent,
          fontWeight: 600,
          textTransform: "none",
          letterSpacing: "0",
          px: 2.5,
          py: 0.5,
          borderRadius: "full",
        },
        editorialOchre: {
          bg: EDITORIAL_TOKENS.colors.apricotSoft,
          color: EDITORIAL_TOKENS.colors.apricotInk,
          fontWeight: 600,
          textTransform: "none",
          letterSpacing: "0",
          px: 2.5,
          py: 0.5,
          borderRadius: "full",
        },
      },
    },
    Drawer: {
      baseStyle: {
        dialog: {
          bg: EDITORIAL_TOKENS.colors.canvas,
          color: EDITORIAL_TOKENS.colors.ink,
        },
        overlay: {
          bg: EDITORIAL_TOKENS.colors.backdrop,
          backdropFilter: "blur(3px)",
        },
      },
    },
    Modal: {
      baseStyle: {
        dialog: {
          bg: EDITORIAL_TOKENS.colors.surfaceElevated,
          color: EDITORIAL_TOKENS.colors.ink,
          border: "1px solid",
          borderColor: EDITORIAL_TOKENS.colors.border,
          borderRadius: "xl",
        },
        overlay: {
          bg: EDITORIAL_TOKENS.colors.backdrop,
          backdropFilter: "blur(4px)",
        },
      },
    },
  },
});

export default editorialTheme;
