import { AgentFab as HcAgentFab, type AgentFabProps } from '../../components/AgentFab/AgentFab';
import { AGENT_PAUSED, useAgentPaused } from '../prototype/agentPaused';

/**
 * Review change: HC/Agent FAB for the prototype's screens. Greyed out and not clickable while the agent is paused
 * (the shortcuts panel's Agent paused switch), with the tooltip "Your agent is paused right now".
 */
export function AgentFab(props: AgentFabProps) {
  const paused = useAgentPaused();
  return <HcAgentFab {...props} disabled={props.disabled || paused} disabledTitle={props.disabledTitle ?? AGENT_PAUSED} />;
}
