import React from 'react';
import {
  Nav,
  NavCategory,
  NavCategoryItem,
  NavItem,
  NavSectionHeader,
  NavSubItem,
  NavSubItemGroup,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { CardUi24Regular, Games24Regular, Home24Regular } from '@fluentui/react-icons';
import { isRoute, type Route } from '../navigation';

interface AppNavigationProps {
  route: Route;
  onNavigate: (route: Route) => void;
}

const useStyles = makeStyles({
  nav: {
    width: '260px',
    flexShrink: 0,
    overflowY: 'auto',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke1}`,
  },
});

/** Persistent app sidebar. Item values are Route ids, so selection always mirrors the current screen. */
const AppNavigation: React.FC<AppNavigationProps> = ({ route, onNavigate }) => {
  const styles = useStyles();
  const category = route.startsWith('pazaak') ? 'pazaak' : route.startsWith('sabacc') ? 'sabacc' : route.startsWith('dejarik') ? 'dejarik' : '';

  return (
    <Nav
      className={styles.nav}
      aria-label="Games"
      selectedValue={route}
      selectedCategoryValue={category}
      defaultOpenCategories={['pazaak', 'sabacc', 'dejarik']}
      onNavItemSelect={(_, data) => {
        const value = String(data.value);
        if (isRoute(value)) onNavigate(value);
      }}
    >
      <NavItem icon={<Home24Regular />} value="home">Home</NavItem>

      <NavSectionHeader>Games</NavSectionHeader>

      <NavCategory value="pazaak">
        <NavCategoryItem icon={<CardUi24Regular />}>Pazaak</NavCategoryItem>
        <NavSubItemGroup>
          <NavSubItem value="pazaak">Play vs AI</NavSubItem>
          <NavSubItem value="pazaak-multiplayer">Multiplayer</NavSubItem>
          <NavSubItem value="pazaak-rules">Rules</NavSubItem>
        </NavSubItemGroup>
      </NavCategory>

      <NavCategory value="sabacc">
        <NavCategoryItem icon={<Games24Regular />}>Corellian Spike Sabacc</NavCategoryItem>
        <NavSubItemGroup>
          <NavSubItem value="sabacc">Play vs AI</NavSubItem>
          <NavSubItem value="sabacc-multiplayer">Multiplayer</NavSubItem>
          <NavSubItem value="sabacc-rules">Rules</NavSubItem>
        </NavSubItemGroup>
      </NavCategory>

      <NavCategory value="dejarik">
        <NavCategoryItem icon={<Games24Regular />}>Dejarik</NavCategoryItem>
        <NavSubItemGroup>
          <NavSubItem value="dejarik">Play</NavSubItem>
          <NavSubItem value="dejarik-multiplayer">Multiplayer</NavSubItem>
          <NavSubItem value="dejarik-rules">Rules</NavSubItem>
        </NavSubItemGroup>
      </NavCategory>
      <NavItem icon={<Games24Regular />} value="kessel" disabled>
        Kessel Sabacc (coming soon)
      </NavItem>
    </Nav>
  );
};

export default AppNavigation;
