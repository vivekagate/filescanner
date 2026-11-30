import { Box, Text } from "@mantine/core";
import { formatPercent } from "../utils/format";
import classes from "./PercentBar.module.css";

/** Compact inline bar + percentage used in table cells. */
export function PercentBar({ value, color }: { value: number; color?: string }) {
  return (
    <Box className={classes.root}>
      <Box className={classes.track}>
        <Box
          className={classes.fill}
          style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }}
        />
      </Box>
      <Text span fz="xs" c="dimmed" className={`${classes.label} tabular`}>
        {formatPercent(value)}
      </Text>
    </Box>
  );
}
