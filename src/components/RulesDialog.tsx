import React from 'react';
import { Button, Dialog, DialogBody, DialogSurface, DialogTitle, makeStyles, tokens } from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  surface: {
    width: 'min(1100px, calc(94 * var(--vw)))',
    maxWidth: 'none',
    maxHeight: 'calc(90 * var(--vh))',
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  body: { display: 'flex', flexDirection: 'column', minHeight: 0, gap: 0 },
  title: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  content: { overflowY: 'auto', minHeight: 0 },
});

/** Rules shown over the current screen, so an in-progress game is never interrupted. */
export const RulesDialog: React.FC<{ open: boolean; title: string; onClose: () => void; children: React.ReactNode }> = ({ open, title, onClose, children }) => {
  const styles = useStyles();
  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) onClose(); }}>
      <DialogSurface className={styles.surface} aria-label={title}>
        <DialogBody className={styles.body}>
          <div className={styles.title}>
            <DialogTitle as="h2">{title}</DialogTitle>
            <Button appearance="subtle" icon={<Dismiss24Regular />} aria-label="Close rules" onClick={onClose} />
          </div>
          <div className={styles.content}>{children}</div>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
};

export default RulesDialog;
