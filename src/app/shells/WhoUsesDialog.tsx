import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { showShortcuts } from '../prototype/DemoTools';
import { openDemoUser, type DemoRole } from '../prototype/demoUser';
import { stepPath } from '../prototype/journeys';
import { NEW_USER_LABEL } from '../prototype/newUser';
// The onboarding pop-up (scrim, panel, ×); no shared HC/Dialog component exists yet
import { Dialog } from '../screens/homeowner/_onboarding';
import './WhoUsesDialog.css';

type User = { icon: IconName; name: string; body: string; role?: DemoRole; demo?: string; note?: string; staff?: { label: string; to: string } };

/**
 * Review change: "Who uses HouseCue" (the six users from the prototype's old home page) as a pop-up, opened by Get
 * started free on the landing page (C39) and by Get started in the signed-out top bar and its phone menus. Was a
 * section of the landing page.
 * - Review change: Homeowners, Landlords, Tenants and Pros each have that role's two user buttons, moved here from the
 *   shortcuts panel (was one Go button): New <role> starts a new user, blank (the sign-up; a new tenant signs in from the
 *   landlord's invite), and Current <role> (review change: was <Role> Demo) signs in as the demo account with its email filled in (openDemoUser in
 *   demoUser.ts, as the panel's buttons did). Admins have one button, Admin, which opens the staff sign-in for the admin console (J4).
 * - Review change: Support team has one button, Support agent, which opens the staff console's sign-in (SS01, J3); the
 *   helper menu's Fill in 6-digit code and Support Demo get through sign-in and the policy.
 * - Review change: on the staff cards the "HouseCue staff" note takes a button-height row in the second button's
 *   place, so Support agent and Admin line up with New <role> on the other four cards (they sat 18px lower).
 * - A button closes the pop-up first. × and Close shut it. Web: 3 x 2 cards; phone: stacked, the pop-up scrolls.
 */
export function WhoUsesDialog({ mobile, onClose }: { mobile: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const start = (role: DemoRole, kind: 'new' | 'current') => {
    onClose();
    navigate(openDemoUser(role, kind));
    // Review change: the helper menu opens, so you choose its fill-in before filling out the form (forms start blank)
    showShortcuts();
  };

  const users: User[] = [
    {
      icon: 'home',
      name: 'Homeowners',
      body: 'Keep your home’s record and a maintenance plan, and let your agent get pros booked, always with your OK.',
      role: 'homeowner',
      demo: 'Current homeowner',
    },
    {
      icon: 'dashboard',
      name: 'Landlords',
      body: 'Keep every rental maintained. Tenants report issues and you approve the work, across one home or a whole portfolio.',
      role: 'landlord',
      demo: 'Current landlord',
    },
    {
      icon: 'users',
      name: 'Tenants',
      body: 'Report an issue, choose when a pro can come in, and confirm when the project’s done.',
      role: 'tenant',
      demo: 'Current tenant',
    },
    {
      icon: 'service',
      name: 'Pros',
      body: 'Get job requests from homeowners’ agents, send quotes and get paid when the work is signed off.',
      role: 'pro',
      demo: 'Current pro',
    },
    {
      icon: 'help',
      name: 'Support team',
      body: 'HouseCue’s support team helps homeowners, tenants and pros by chat, email and call-back.',
      note: 'HouseCue staff',
      staff: { label: 'Support agent', to: stepPath('support-sign-in', 1, 'support') },
    },
    {
      icon: 'shield',
      name: 'Admins',
      body: 'Run the platform: approving pros, payments, disputes and the safety controls on every agent.',
      note: 'HouseCue staff',
      staff: { label: 'Admin', to: stepPath('admin-sign-in', 1, 'admin') },
    },
  ];

  return (
    <Dialog
      title="Who uses HouseCue"
      width={mobile ? 342 : 960}
      className={`hc-who${mobile ? ' hc-who--mobile' : ''}`}
      onClose={onClose}
      actions={
        <Button variant="secondary" size="large" fullWidth={mobile} onClick={onClose}>
          Close
        </Button>
      }
    >
      <p className="hc-medium hc-muted">One home record, shared with the people who look after it.</p>
      <ul className="hc-who__grid">
        {users.map((u) => (
          <Card
            key={u.name}
            className={`hc-who__user${u.role || u.staff ? '' : ' hc-who__user--disabled'}`}
            aria-disabled={u.role || u.staff ? undefined : true}
            as="li"
            padding="large"
            gap={3}
          >
            <span className="hc-who__icon">
              <Icon name={u.icon} size={24} />
            </span>
            <h3 className="hc-large-bold">{u.name}</h3>
            <p className="hc-medium hc-muted">{u.body}</p>
            <div className="hc-who__foot">
              {u.role ? (
                <>
                  <Button size="small" onClick={() => start(u.role!, 'new')}>
                    {NEW_USER_LABEL[u.role]}
                  </Button>
                  <Button variant="secondary" size="small" onClick={() => start(u.role!, 'current')}>
                    {u.demo}
                  </Button>
                </>
              ) : u.staff ? (
                <>
                  <Button
                    size="small"
                    onClick={() => {
                      onClose();
                      navigate(u.staff!.to);
                      showShortcuts();
                    }}
                  >
                    {u.staff.label}
                  </Button>
                  <p className="hc-who__note hc-small hc-muted">{u.note}</p>
                </>
              ) : (
                <p className="hc-small hc-muted">{u.note}</p>
              )}
            </div>
          </Card>
        ))}
      </ul>
    </Dialog>
  );
}
