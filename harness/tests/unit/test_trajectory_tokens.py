from __future__ import annotations

from kab.eval.trajectory import Trajectory, TrajectoryStep


def test_trajectory_sums_per_step_token_deltas() -> None:
    trajectory = Trajectory(task_id=1, agent_id="test", run_id="test")

    trajectory.add_step(TrajectoryStep(step_idx=0, tokens_used=120))
    trajectory.add_step(TrajectoryStep(step_idx=1, tokens_used=35))
    trajectory.add_step(TrajectoryStep(step_idx=2, tokens_used=0))

    assert trajectory.total_tokens == 155
