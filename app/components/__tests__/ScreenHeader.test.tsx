import { render, fireEvent } from '@testing-library/react-native';
import ScreenHeader from '../ScreenHeader';

test('renders title without GAMETRACE eyebrow or back button when onBack is undefined', async () => {
    const { getByText, queryByText, queryByRole } = await render(<ScreenHeader title="Add session" />);

    expect(getByText('Add session')).toBeTruthy();
    expect(queryByText('GAMETRACE')).toBeNull();
    expect(queryByRole('button')).toBeNull();
});

test('renders back button when onBack is provided and calls it on press', async () => {
    const onBack = jest.fn();
    const { getByText, queryByText, getByRole } = await render(
        <ScreenHeader title="Edit session" onBack={onBack} backLabel="Back" />,
    );

    expect(getByText('Edit session')).toBeTruthy();
    expect(queryByText('GAMETRACE')).toBeNull();
    expect(getByText('Back')).toBeTruthy();

    await fireEvent.press(getByRole('button'));
    expect(onBack).toHaveBeenCalledTimes(1);
});
