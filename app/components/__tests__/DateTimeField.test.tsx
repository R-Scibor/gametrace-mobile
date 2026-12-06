import { render } from '@testing-library/react-native';
import DateTimeField from '../DateTimeField';
import { formatFieldDateTime } from '../../utils/dateFormat';
import i18n from '../../i18n';

test('renders placeholder when value is null', async () => {
    const { getByText } = await render(<DateTimeField value={null} onChange={() => {}} />);
    expect(getByText('Wybierz...')).toBeTruthy();
});

test('renders formatted date and time without seconds when value is set', async () => {
    const d = new Date(2026, 10, 30, 19, 39, 18);
    const { getByText } = await render(<DateTimeField value={d} onChange={() => {}} />);
    const expected = formatFieldDateTime(d, i18n.language);
    expect(getByText(expected)).toBeTruthy();
    expect(expected).not.toContain(':18');
});
