import { ActionIcon, Badge, Group, Paper, Stack, Title } from "@mantine/core";
import { useLayoutEffect, useRef } from "react";
import type { Category, TodayTask } from "../../domain/types";
import { TodayTaskRow } from "./TodayTaskRow";

type Props = {
  today: string;
  activeTasks: TodayTask[];
  categories: Category[];
  onMoveColumn: (categoryId: string, direction: -1 | 1) => void;
  expandedTaskIds: string[];
  onExpandedTaskIdsChange: (taskIds: string[]) => void;
  onComplete: (taskId: string, scheduledDate: string) => void;
  onPostponeToDate: (taskId: string, scheduledDate: string, toDate: string) => void;
  onEdit: (taskId: string) => void;
  onDeactivate: (taskId: string) => void;
};

export function TodayActiveColumns({
  today,
  activeTasks,
  categories,
  onMoveColumn,
  expandedTaskIds,
  onExpandedTaskIdsChange,
  onComplete,
  onPostponeToDate,
  onEdit,
  onDeactivate
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const categoryOrder = new Map(categories.map((category, index) => [category.id, index]));
  const groupedTasks = [...activeTasks.reduce((groups, item) => {
    const group = groups.get(item.category.id);
    if (group) {
      group.tasks.push(item);
    } else {
      groups.set(item.category.id, { category: item.category, tasks: [item] });
    }
    return groups;
  }, new Map<string, { category: Category; tasks: TodayTask[] }>()).values()].sort(
    (left, right) =>
      (categoryOrder.get(left.category.id) ?? Number.MAX_SAFE_INTEGER) -
      (categoryOrder.get(right.category.id) ?? Number.MAX_SAFE_INTEGER)
  );

  useLayoutEffect(() => {
    const board = boardRef.current;
    const scrollArea = board?.closest(".today-scroll-area");
    if (!board || !scrollArea) return;

    const columns = Array.from(board.querySelectorAll<HTMLElement>(":scope > .today-category-column"));

    function updateLayout(board: HTMLDivElement, scrollArea: Element) {
      const style = getComputedStyle(board);
      const columnGap = parseFloat(style.columnGap) || 0;
      const rowGap = parseFloat(style.rowGap) || 0;
      const bottomPadding = parseFloat(style.paddingBottom) || 0;
      const availableHeight = scrollArea.clientHeight - bottomPadding;
      const columnWidth = (scrollArea.clientWidth - (columns.length - 1) * columnGap) / columns.length;

      // Keep widths independent of packing so moving a category cannot change its measured height.
      board.style.gridAutoColumns = `max(360px, ${Math.max(0, columnWidth)}px)`;
      const heights = columns.map((column) => column.getBoundingClientRect().height);
      let track = 1;
      let usedHeight = 0;

      columns.forEach((column, index) => {
        const height = heights[index];
        let top = usedHeight > 0 ? usedHeight + rowGap : 0;
        if (top > 0 && top + height > availableHeight) {
          track += 1;
          top = 0;
        }

        column.style.gridColumnStart = String(track);
        column.style.marginTop = `${top}px`;
        usedHeight = top + height;
      });
    }

    updateLayout(board, scrollArea);
    const observer = new ResizeObserver(() => updateLayout(board, scrollArea));
    observer.observe(scrollArea);
    columns.forEach((column) => observer.observe(column, { box: "border-box" }));
    return () => observer.disconnect();
  });

  return (
    <div ref={boardRef} className="today-active-columns" aria-label="Aktywne zadania według kategorii">
      {groupedTasks.map(({ category, tasks }, index) => (
        <Paper className="today-category-column" component="section" aria-label={`Kategoria: ${category.name}`} key={category.id} withBorder radius="md" p="md">
          <Group className="today-category-column-header" justify="space-between" align="center" gap="sm">
            <Group gap="xs">
              <span className="today-category-color" style={{ backgroundColor: category.color }} aria-hidden="true" />
              <Title order={2}>{category.name}</Title>
            </Group>
            <Group gap={4} wrap="nowrap">
              <Badge variant="light">{tasks.length}</Badge>
              <ActionIcon type="button" variant="default" aria-label={`Przesuń w lewo: ${category.name}`} title="Przesuń w lewo" disabled={index === 0} onClick={() => onMoveColumn(category.id, -1)}>
                <span aria-hidden="true">←</span>
              </ActionIcon>
              <ActionIcon type="button" variant="default" aria-label={`Przesuń w prawo: ${category.name}`} title="Przesuń w prawo" disabled={index === groupedTasks.length - 1} onClick={() => onMoveColumn(category.id, 1)}>
                <span aria-hidden="true">→</span>
              </ActionIcon>
            </Group>
          </Group>
          <Stack className="today-category-column-tasks" gap={0}>
            {tasks.map((item) => {
              const expanded = expandedTaskIds.includes(item.task.id);
              return (
                <TodayTaskRow
                  key={item.task.id}
                  item={item}
                  today={today}
                  expanded={expanded}
                  onToggleExpanded={() => onExpandedTaskIdsChange(expanded ? expandedTaskIds.filter((taskId) => taskId !== item.task.id) : [...expandedTaskIds, item.task.id])}
                  onComplete={onComplete}
                  onPostponeToDate={onPostponeToDate}
                  onEdit={onEdit}
                  onDeactivate={onDeactivate}
                />
              );
            })}
          </Stack>
        </Paper>
      ))}
    </div>
  );
}
