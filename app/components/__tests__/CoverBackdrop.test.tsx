import React from 'react';
import { render } from '@testing-library/react-native';
import CoverBackdrop from '../CoverBackdrop';
import { useLocalCoversStore } from '../../store/localCoversStore';

beforeEach(() => {
  useLocalCoversStore.setState({ covers: {} });
});

test('renders a non-interactive backdrop when a cover url exists', async () => {
  const { getByTestId } = await render(<CoverBackdrop gameId={1} fallbackUri="https://img.example/c.jpg" bleed={20} />);
  const node = getByTestId('cover-backdrop');
  expect(node.props.pointerEvents).toBe('none');
});

test('renders nothing without a cover', async () => {
  const { queryByTestId } = await render(<CoverBackdrop gameId={1} fallbackUri={null} />);
  expect(queryByTestId('cover-backdrop')).toBeNull();
});
