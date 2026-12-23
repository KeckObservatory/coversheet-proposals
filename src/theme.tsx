import { createTheme } from '@mui/material/styles';

// Colors carried over from the PHP app (pi.css and the inline styles in mainlandObs.php)
export const keckColors = {
  background: '#668cb1',
  formHeader: '#330033',
  adminHeader: '#eedd88',
  tableHeader: '#A8AEA6',
  tableBody: '#ECF0F1',
  rowGrey: '#e6e6e6',
  warning: '#FF7F00',
  denied: '#FF0000',
  flagged: '#ff6666',
}

export const handleTheme = () => {
  return createTheme({
    palette: {
      mode: 'light',
      primary: {
        main: '#00009C',
      },
      secondary: {
        main: '#eeee11',
      },
      background: {
        default: keckColors.background,
      },
    },
    typography: {
      fontSize: 13,
    },
    components: {
      MuiTableCell: {
        styleOverrides: {
          root: {
            padding: '5px',
            borderBottom: '1px solid #000',
            // An outlined field's floating label sits ~9px above its box; without room it runs
            // into the row border above.
            '&:has(.MuiInputLabel-root)': {
              paddingTop: '12px',
            },
          },
          head: {
            backgroundColor: keckColors.tableHeader,
            color: '#000',
            fontWeight: 700,
          },
        },
      },
    },
  })
}
