import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import HeroSpotlight from '../HeroSpotlight';
import type { GameStats, Session } from '../../types/api';

const baseSession: Session = {
  id: 1,
  game_id: 5,
  game: { id: 5, primary_name: 'Hollow Knight', cover_image_url: null },
  start_time: '2026-10-12T18:00:00.000Z',
  end_time: '2026-10-12T19:15:00.000Z',
  duration_seconds: 4500,
  status: 'COMPLETED',
  source: 'BOT',
  notes: null,
  created_at: '2026-10-12T19:15:00.000Z',
};

test('renders "-" placeholders instead of em dashes when stats are null', async () => {
  const { getAllByText, queryByText } = await render(
    <HeroSpotlight session={baseSession} stats={null} onPress={jest.fn()} />,
  );

  expect(getAllByText('-')).toHaveLength(3);
  expect(queryByText('—')).toBeNull();
});

test('uses height 124 by default and applies custom height prop', async () => {
  const stats: GameStats = {
    game_id: 5,
    total_seconds: 7200,
    session_count: 2,
    first_played: '2026-10-01T18:00:00.000Z',
    last_played: '2026-10-12T19:15:00.000Z',
  };
  const { getByText, rerender } = await render(
    <HeroSpotlight session={baseSession} stats={stats} onPress={jest.fn()} />,
  );

  const findRow = (node: any): any => {
    let cur = node;
    while (cur && cur.parent) {
      const flat = StyleSheet.flatten(cur.props?.style);
      if (flat && flat.flexDirection === 'row' && typeof flat.height === 'number') {
        return flat;
      }
      cur = cur.parent;
    }
    return null;
  };

  expect(findRow(getByText('Hollow Knight'))).toMatchObject({ height: 124 });

  await rerender(
    <HeroSpotlight session={baseSession} stats={stats} onPress={jest.fn()} height={140} />,
  );
  expect(findRow(getByText('Hollow Knight'))).toMatchObject({ height: 140 });
});
