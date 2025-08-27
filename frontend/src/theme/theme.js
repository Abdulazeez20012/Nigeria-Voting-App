import { createTheme } from '@mui/material/styles';

// Nigeria color palette (green and white)
const nigeriaColors = {
  primary: {
    main: '#008753', // Nigeria green
    light: '#34a27c',
    dark: '#005c3a',
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#ffffff', // Nigeria white
    light: '#f5f5f5',
    dark: '#e0e0e0',
    contrastText: '#008753',
  },
  success: {
    main: '#4caf50',
    light: '#81c784',
    dark: '#388e3c',
  },
  error: {
    main: '#f44336',
    light: '#e57373',
    dark: '#d32f2f',
  },
  warning: {
    main: '#ff9800',
    light: '#ffb74d',
    dark: '#f57c00',
  },
  info: {
    main: '#2196f3',
    light: '#64b5f6',
    dark: '#1976d2',
  },
  background: {
    default: '#f8f9fa',
    paper: '#ffffff',
  },
  text: {
    primary: '#2c3e50',
    secondary: '#7f8c8d',
  },
};

// Create base theme
export const theme = createTheme({
  palette: nigeriaColors,
  typography: {
    fontFamily: [
      'Inter',
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
    h1: {
      fontWeight: 700,
      fontSize: '2.5rem',
      color: nigeriaColors.primary.main,
    },
    h2: {
      fontWeight: 600,
      fontSize: '2rem',
      color: nigeriaColors.primary.main,
    },
    h3: {
      fontWeight: 600,
      fontSize: '1.75rem',
      color: nigeriaColors.primary.main,
    },
    h4: {
      fontWeight: 600,
      fontSize: '1.5rem',
      color: nigeriaColors.text.primary,
    },
    h5: {
      fontWeight: 500,
      fontSize: '1.25rem',
      color: nigeriaColors.text.primary,
    },
    h6: {
      fontWeight: 500,
      fontSize: '1.1rem',
      color: nigeriaColors.text.primary,
    },
    subtitle1: {
      fontSize: '1rem',
      color: nigeriaColors.text.secondary,
    },
    subtitle2: {
      fontSize: '0.875rem',
      color: nigeriaColors.text.secondary,
    },
    body1: {
      fontSize: '1rem',
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    button: {
      textTransform: 'none',
      fontWeight: 500,
    },
  },
  shape: {
    borderRadius: 8,
  },
  spacing: 8,
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          borderRadius: 8,
          padding: '8px 16px',
          '&:hover': {
            transform: 'translateY(-1px)',
            boxShadow: '0 4px 8px rgba(0, 0, 0, 0.2)',
          },
        },
        contained: {
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        },
        outlined: {
          borderWidth: 2,
          '&:hover': {
            borderWidth: 2,
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
          '&:hover': {
            boxShadow: '0 8px 12px rgba(0, 0, 0, 0.15)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
        elevation1: {
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        },
        elevation2: {
          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
        },
        elevation3: {
          boxShadow: '0 6px 8px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: nigeriaColors.primary.main,
          color: nigeriaColors.primary.contrastText,
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: nigeriaColors.background.paper,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: '4px 8px',
          '&.Mui-selected': {
            backgroundColor: nigeriaColors.primary.light,
            color: nigeriaColors.primary.contrastText,
            '&:hover': {
              backgroundColor: nigeriaColors.primary.main,
            },
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 16,
        },
      },
    },
  },
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 960,
      lg: 1280,
      xl: 1920,
    },
  },
});

// Dark theme variant
export const darkTheme = createTheme({
  ...theme,
  palette: {
    ...nigeriaColors,
    mode: 'dark',
    background: {
      default: '#121212',
      paper: '#1e1e1e',
    },
    text: {
      primary: '#ffffff',
      secondary: '#b3b3b3',
    },
  },
});

// Custom theme utilities
export const themeUtils = {
  // Responsive font sizes
  responsiveFontSizes: {
    h1: {
      fontSize: '2.5rem',
      [theme.breakpoints.down('md')]: {
        fontSize: '2rem',
      },
      [theme.breakpoints.down('sm')]: {
        fontSize: '1.75rem',
      },
    },
    h2: {
      fontSize: '2rem',
      [theme.breakpoints.down('md')]: {
        fontSize: '1.75rem',
      },
      [theme.breakpoints.down('sm')]: {
        fontSize: '1.5rem',
      },
    },
    // Add more responsive sizes as needed
  },

  // Common spacing values
  spacing: {
    section: theme.spacing(4),
    container: theme.spacing(2),
    card: theme.spacing(2),
    button: theme.spacing(1),
  },

  // Z-index layers
  zIndex: {
    appBar: 1100,
    drawer: 1200,
    modal: 1300,
    snackbar: 1400,
    tooltip: 1500,
  },
};

export default theme;
