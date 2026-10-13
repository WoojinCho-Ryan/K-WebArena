"""Jinja2 기반 HTML 대시보드 생성기.

평가 결과를 시각적으로 표현하는 HTML 보고서를 생성한다.
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

import structlog
from jinja2 import Environment, Template

from kab.eval.metrics import AggregateMetrics, EvalResult

__all__ = ["generate_dashboard"]

log = structlog.get_logger(__name__)

_DASHBOARD_TEMPLATE = """<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>KAB 대시보드 — {{ run_id }}</title>
<style>
  body { font-family: 'Malgun Gothic', sans-serif; margin: 0; background: #f5f5f5; color: #333; }
  .header { background: #2c3e50; color: white; padding: 20px 40px; }
  .header h1 { margin: 0; font-size: 24px; }
  .header p { margin: 5px 0 0; opacity: 0.8; font-size: 14px; }
  .container { max-width: 1200px; margin: 30px auto; padding: 0 20px; }
  .metrics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 30px; }
  .metric-card { background: white; border-radius: 8px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); text-align: center; }
  .metric-card .value { font-size: 36px; font-weight: bold; color: #2c3e50; }
  .metric-card .label { font-size: 13px; color: #666; margin-top: 5px; }
  .metric-card.success .value { color: #27ae60; }
  .metric-card.warning .value { color: #e67e22; }
  .section { background: white; border-radius: 8px; padding: 24px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 20px; }
  .section h2 { margin: 0 0 16px; font-size: 18px; border-bottom: 2px solid #ecf0f1; padding-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #ecf0f1; padding: 10px; text-align: left; font-size: 13px; }
  td { padding: 10px; border-bottom: 1px solid #ecf0f1; font-size: 13px; }
  tr:hover td { background: #f8f9fa; }
  .badge { display: inline-block; padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; }
  .badge-pass { background: #d4edda; color: #155724; }
  .badge-fail { background: #f8d7da; color: #721c24; }
  .badge-easy { background: #cce5ff; color: #004085; }
  .badge-normal { background: #d1ecf1; color: #0c5460; }
  .badge-medium { background: #fff3cd; color: #856404; }
  .badge-hard { background: #f8d7da; color: #721c24; }
  .progress-bar { height: 8px; background: #ecf0f1; border-radius: 4px; overflow: hidden; }
  .progress-fill { height: 100%; background: #27ae60; border-radius: 4px; }
  .group-table td:last-child { min-width: 120px; }
  .timestamp { text-align: right; color: #666; font-size: 12px; margin-top: 20px; }
</style>
</head>
<body>
<div class="header">
  <h1>🤖 Korean Agent Benchmark</h1>
  <p>Run ID: {{ run_id }} | Agent: {{ agent_id }} | {{ timestamp }}</p>
</div>
<div class="container">
  <!-- 요약 메트릭 -->
  <div class="metrics-grid">
    <div class="metric-card {{ 'success' if metrics.success_rate >= 0.7 else 'warning' }}">
      <div class="value">{{ (metrics.success_rate * 100) | round(1) }}%</div>
      <div class="label">성공률</div>
    </div>
    <div class="metric-card">
      <div class="value">{{ metrics.passed }} / {{ metrics.total }}</div>
      <div class="label">성공 / 전체</div>
    </div>
    <div class="metric-card">
      <div class="value">{{ metrics.mean_score | round(2) }}</div>
      <div class="label">평균 점수 (0~5)</div>
    </div>
    <div class="metric-card">
      <div class="value">{{ metrics.mean_steps | round(1) }}</div>
      <div class="label">평균 스텝</div>
    </div>
    <div class="metric-card">
      <div class="value">{{ metrics.mean_elapsed | round(1) }}s</div>
      <div class="label">평균 실행 시간</div>
    </div>
    <div class="metric-card">
      <div class="value">${{ metrics.total_cost | round(4) }}</div>
      <div class="label">총 비용 (USD)</div>
    </div>
  </div>

  <!-- 그룹별 통계 -->
  <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-bottom: 20px;">
    {% for group_name, group_data in [('카테고리별', metrics.by_category), ('난이도별', metrics.by_difficulty), ('평가타입별', metrics.by_eval_type)] %}
    <div class="section">
      <h2>{{ group_name }}</h2>
      <table class="group-table">
        <tr><th>구분</th><th>전체</th><th>성공</th><th>성공률</th></tr>
        {% for key, stat in group_data.items() %}
        <tr>
          <td>{{ key }}</td>
          <td>{{ stat.total }}</td>
          <td>{{ stat.passed }}</td>
          <td>
            <div class="progress-bar">
              <div class="progress-fill" style="width: {{ (stat.success_rate * 100) | round(1) }}%"></div>
            </div>
            {{ (stat.success_rate * 100) | round(1) }}%
          </td>
        </tr>
        {% endfor %}
      </table>
    </div>
    {% endfor %}
  </div>

  <!-- 태스크별 상세 결과 -->
  <div class="section">
    <h2>태스크별 상세 결과</h2>
    <table>
      <tr>
        <th>ID</th><th>의도</th><th>카테고리</th><th>난이도</th>
        <th>평가타입</th><th>스텝</th><th>시간</th><th>결과</th>
      </tr>
      {% for r in results %}
      <tr>
        <td>{{ r.task_id }}</td>
        <td>{{ r.agent_answer[:40] or '—' }}{% if r.agent_answer | length > 40 %}...{% endif %}</td>
        <td>{{ r.category }}</td>
        <td><span class="badge badge-{{ r.difficulty }}">{{ r.difficulty }}</span></td>
        <td>{{ r.eval_type }}</td>
        <td>{{ r.total_steps }}</td>
        <td>{{ r.elapsed_seconds | round(1) }}s</td>
        <td><span class="badge {{ 'badge-pass' if r.passed else 'badge-fail' }}">
          {{ '✓ 성공' if r.passed else '✗ 실패' }}
        </span></td>
      </tr>
      {% if r.error %}
      <tr>
        <td colspan="8" style="color: #dc3545; font-size: 12px; padding-left: 30px;">
          오류: {{ r.error }}
        </td>
      </tr>
      {% endif %}
      {% endfor %}
    </table>
  </div>

  <p class="timestamp">생성 시각: {{ generated_at }}</p>
</div>
</body>
</html>"""


def generate_dashboard(
    results: list[EvalResult],
    metrics: AggregateMetrics,
    run_id: str,
    agent_id: str,
    output_path: str,
) -> Path:
    """HTML 대시보드를 생성하고 저장한다.

    Args:
        results: 평가 결과 목록.
        metrics: 집계 통계.
        run_id: 실행 ID.
        agent_id: 에이전트 ID.
        output_path: 저장할 HTML 파일 경로.

    Returns:
        생성된 HTML 파일 경로.
    """
    env = Environment(autoescape=True)
    template: Template = env.from_string(_DASHBOARD_TEMPLATE)

    html = template.render(
        results=results,
        metrics=metrics,
        run_id=run_id,
        agent_id=agent_id,
        timestamp=datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC"),
        generated_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    )

    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        f.write(html)

    log.info("대시보드 생성 완료", path=str(out_path))
    return out_path
