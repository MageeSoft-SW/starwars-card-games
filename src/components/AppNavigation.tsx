import React from 'react';
import {
  Nav,
  NavItem,
  NavCategory,
  NavCategoryItem,
  NavSubItem,
  NavSubItemGroup,
  NavSectionHeader,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  Home24Regular,
  CardUi24Regular,
  Games24Regular,
} from '@fluentui/react-icons';

type NavTarget = 'menu' | 'pazaak' | 'pazaak-multiplayer' | 'pazaak-rules';

interface AppNavigationProps {
  currentGame: string;
  onGameSelect: (game: NavTarget) => void;
}

const useStyles = makeStyles({
  nav: {
    width: '250px',
    flexShrink: 0,
    overflowY: 'auto',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke1}`,
  },
});

const NAV_TARGETS: readonly NavTarget[] = ['menu', 'pazaak', 'pazaak-multiplayer', 'pazaak-rules'];

const AppNavigation: React.FC<AppNavigationProps> = ({ currentGame, onGameSelect }) => {
  const styles = useStyles();
  const selectedValue = (NAV_TARGETS as readonly string[]).includes(currentGame) ? currentGame : undefined;
  const selectedCategoryValue = currentGame.startsWith('pazaak') ? 'pazaak' : undefined;

  return (
    <Nav
      className={styles.nav}
      selectedValue={selectedValue}
      selectedCategoryValue={selectedCategoryValue}
      defaultOpenCategories={['pazaak']}
      onNavItemSelect={(_, data) => {
        const value = data.value as string;
        if ((NAV_TARGETS as readonly string[]).includes(value)) {
          onGameSelect(value as NavTarget);
        }
      }}
    >
      <NavItem icon={<Home24Regular />} value="menu">
        Home
      </NavItem>

      <NavSectionHeader>Games</NavSectionHeader>

      <NavCategory value="pazaak">
        <NavCategoryItem icon={<CardUi24Regular />}>Pazaak</NavCategoryItem>
        <NavSubItemGroup>
          <NavSubItem value="pazaak">Vs AI</NavSubItem>
          <NavSubItem value="pazaak-multiplayer">Multiplayer</NavSubItem>
          <NavSubItem value="pazaak-rules">Rules</NavSubItem>
        </NavSubItemGroup>
      </NavCategory>

      <NavItem icon={<Games24Regular />} value="sabacc" disabled>
        Sabacc (Coming Soon)
      </NavItem>
    </Nav>
  );
};

export default AppNavigation;
