import React from 'react';
import { render } from '@testing-library/react-native';
import {
    ReviewIcon,
    CloseIcon,
    MoreIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    SortChevronIcon,
} from '../UiIcons';

test('renders all UI icons without crashing', async () => {
    for (const element of [
        <ReviewIcon color="#dcb95c" size={14} />,
        <CloseIcon color="#1a1410" size={14} />,
        <MoreIcon color="#ebe7e0" size={18} />,
        <ChevronLeftIcon color="#ebe7e0" size={18} />,
        <ChevronRightIcon color="#ebe7e0" size={18} />,
        <SortChevronIcon color="#ff7a1a" size={12} direction="asc" />,
        <SortChevronIcon color="#ff7a1a" size={12} direction="desc" />,
    ]) {
        const { toJSON } = await render(element);
        expect(toJSON()).toBeTruthy();
    }
});
