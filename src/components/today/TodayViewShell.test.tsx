import { MantineProvider } from "@mantine/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TodayTask } from "../../domain/types";
import { TodayViewShell } from "./TodayViewShell";

function todayTask({
  id,
  title,
  categoryId,
  categoryName
}: {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
}): TodayTask {
  return {
    task: {
      id,
      title,
      categoryId,
      assigneeId: "person-ola",
      taskTypeId: "type-task",
      priorityId: "priority-normal",
      schedule: { mode: "oneTime", date: "2026-07-05" },
      active: true,
      createdAt: "2026-07-05T08:00:00.000Z",
      updatedAt: "2026-07-05T08:00:00.000Z"
    },
    category: { id: categoryId, name: categoryName, color: "#40c057" },
    assignee: { id: "person-ola", name: "Ola" },
    taskType: { id: "type-task", name: "Zadanie", active: true, order: 0 },
    priority: { id: "priority-normal", name: "Normalny", active: true, order: 0 },
    scheduledDate: "2026-07-05",
    isOverdue: false,
    completionCount: 0
  };
}

const activeTasks = [
  todayTask({ id: "task-home-a", title: "Alfa dom", categoryId: "cat-home", categoryName: "Dom" }),
  todayTask({ id: "task-work", title: "Beta praca", categoryId: "cat-work", categoryName: "Praca" }),
  todayTask({ id: "task-home-c", title: "Gamma dom", categoryId: "cat-home", categoryName: "Dom" })
];

function renderView(overrides: Partial<React.ComponentProps<typeof TodayViewShell>> = {}) {
  return render(
    <MantineProvider>
      <TodayViewShell
        today="2026-07-05"
        dateLabel="5 lipca 2026"
        activeTasks={activeTasks}
        completedToday={[]}
        categories={[
          { id: "cat-home", name: "Dom", color: "#40c057" },
          { id: "cat-work", name: "Praca", color: "#228be6" },
          { id: "cat-empty", name: "Pusta", color: "#868e96" }
        ]}
        assignees={[{ id: "person-ola", name: "Ola" }]}
        onAdd={vi.fn()}
        onComplete={vi.fn()}
        onPostponeToDate={vi.fn()}
        onEdit={vi.fn()}
        onDeactivate={vi.fn()}
        {...overrides}
      />
    </MantineProvider>
  );
}

describe("TodayViewShell layout", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("filters daily tasks in both layouts and combines the daily filter with people", async () => {
    const user = userEvent.setup();
    const daily: TodayTask = {
      ...activeTasks[0],
      task: { ...activeTasks[0].task, schedule: { mode: "recurring", startDate: "2026-07-05", recurrence: { type: "daily" } } }
    };
    renderView({
      activeTasks: [daily, activeTasks[1]],
      completedToday: [
        { ...daily, task: { ...daily.task, id: "done-daily", title: "Codzienne wykonane" } },
        { ...activeTasks[1], task: { ...activeTasks[1].task, id: "done-once", title: "Jednorazowe wykonane" } }
      ]
    });

    await user.click(screen.getByRole("button", { name: "Codzienne", pressed: false }));
    expect(screen.getByText("Alfa dom")).toBeInTheDocument();
    expect(screen.queryByText("Beta praca")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Wykonane dzisiaj (1)" }));
    expect(screen.getByText("Codzienne wykonane")).toBeInTheDocument();
    expect(screen.queryByText("Jednorazowe wykonane")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lista" }));
    expect(screen.getByText("Alfa dom")).toBeInTheDocument();
    expect(screen.queryByText("Beta praca")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ola" }));
    expect(screen.queryByText("Alfa dom")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Brak codziennych zadań dla wybranych osób.");
    await user.click(screen.getByRole("button", { name: "Ola" }));
    await user.click(screen.getByRole("button", { name: "Codzienne", pressed: true }));
    expect(screen.getByText("Beta praca")).toBeInTheDocument();
    expect(screen.getByText("Jednorazowe wykonane")).toBeInTheDocument();
  });

  it("filters both layouts and completed tasks by any selected configured person, including none", async () => {
    const user = userEvent.setup();
    const janTask = {
      ...activeTasks[1],
      task: { ...activeTasks[1].task, assigneeId: "person-jan" },
      assignee: { id: "person-jan", name: "Jan" }
    };
    renderView({
      assignees: [activeTasks[0].assignee, janTask.assignee, { id: "person-ania", name: "Ania" }],
      activeTasks: [activeTasks[0], janTask],
      completedToday: [
        { ...activeTasks[2], task: { ...activeTasks[2].task, title: "Wykonane Oli" } },
        { ...janTask, task: { ...janTask.task, id: "done-jan", title: "Wykonane Jana" } }
      ]
    });
    const filters = screen.getByRole("group", { name: "Filtr osób" });
    expect(within(filters).getAllByRole("button", { pressed: true })).toHaveLength(3);
    expect(within(filters).getAllByRole("button")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Wykonane dzisiaj (2)" }));

    await user.click(within(filters).getByRole("button", { name: "Ola" }));
    expect(screen.queryByText("Alfa dom")).not.toBeInTheDocument();
    expect(screen.getByText("Beta praca")).toBeInTheDocument();
    expect(screen.queryByText("Wykonane Oli")).not.toBeInTheDocument();
    expect(screen.getByText("Wykonane Jana")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Kategoria: Dom" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lista" }));
    expect(screen.getByText("Beta praca")).toBeInTheDocument();
    expect(screen.queryByText("Alfa dom")).not.toBeInTheDocument();
    await user.click(within(filters).getByRole("button", { name: "Jan" }));
    expect(screen.queryByText("Beta praca")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Brak zadań dla wybranych osób.");
    await user.click(within(filters).getByRole("button", { name: "Ania" }));
    expect(within(filters).queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Wykonane dzisiaj (0)" })).toBeInTheDocument();

    await user.click(within(filters).getByRole("button", { name: "Ola" }));
    await user.click(within(filters).getByRole("button", { name: "Jan" }));
    await user.click(within(filters).getByRole("button", { name: "Ania" }));
    expect(screen.getByText("Alfa dom")).toBeInTheDocument();
    expect(screen.getByText("Beta praca")).toBeInTheDocument();
    expect(screen.getByText("Wykonane Oli")).toBeInTheDocument();
    expect(screen.getByText("Wykonane Jana")).toBeInTheDocument();
  });

  it("shows category columns by default and preserves task order inside each column", () => {
    renderView();

    expect(screen.getByRole("button", { name: "Kolumny", pressed: true })).toBeInTheDocument();
    const columns = screen.getAllByRole("region", { name: /Kategoria:/ });
    expect(columns.map((column) => column.getAttribute("aria-label"))).toEqual(["Kategoria: Dom", "Kategoria: Praca"]);
    expect(within(columns[0]).getAllByRole("article").map((task) => task.textContent)).toEqual([
      expect.stringContaining("Alfa dom"),
      expect.stringContaining("Gamma dom")
    ]);
    expect(within(columns[1]).getAllByRole("article")[0]).toHaveTextContent("Beta praca");
  });

  it("stacks whole category columns within the scroll area and repacks them when their heights change", () => {
    const categories = ["Dom", "Praca", "Zakupy", "Projekty", "Inne"].map((name) => ({ id: name, name, color: "#40c057" }));
    const heights = new Map(categories.map(({ name }) => [`Kategoria: ${name}`, name === "Projekty" ? 400 : 100]));
    const originalGetComputedStyle = window.getComputedStyle;
    const rectangle = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, 0, 0, heights.get(this.getAttribute("aria-label") ?? "") ?? 0);
    });
    const width = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1200);
    const height = vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(340);
    const styles = vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
      const style = originalGetComputedStyle(element);
      if (element.classList.contains("today-active-columns")) {
        style.columnGap = "16px";
        style.rowGap = "16px";
        style.paddingBottom = "8px";
      }
      return style;
    });
    let updateLayout: (() => void) | undefined;
    const OriginalResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class extends OriginalResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {
        super(callback);
      }

      override observe(element: Element) {
        if (element.classList.contains("today-scroll-area")) {
          updateLayout = () => this.callback([], this);
        }
      }
    };

    try {
      renderView({ categories, activeTasks: categories.map(({ id, name }) => todayTask({ id, title: name, categoryId: id, categoryName: name })) });
      const positions = () => screen.getAllByRole("region", { name: /Kategoria:/ }).map((column) => [column.style.gridColumnStart, column.style.marginTop]);

      expect(positions()).toEqual([["1", "0px"], ["1", "116px"], ["1", "232px"], ["2", "0px"], ["3", "0px"]]);

      heights.set("Kategoria: Praca", 101);
      updateLayout?.();
      expect(positions()).toEqual([["1", "0px"], ["1", "116px"], ["2", "0px"], ["3", "0px"], ["4", "0px"]]);

      height.mockReturnValue(650);
      updateLayout?.();
      expect(positions()).toEqual([["1", "0px"], ["1", "116px"], ["1", "233px"], ["2", "0px"], ["2", "416px"]]);
    } finally {
      rectangle.mockRestore();
      width.mockRestore();
      height.mockRestore();
      styles.mockRestore();
      window.ResizeObserver = OriginalResizeObserver;
    }
  });

  it("switches to the flat list and remembers that choice", async () => {
    renderView();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Lista" }));

    expect(screen.getByRole("button", { name: "Lista", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Aktywne zadania" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Kategoria:/ })).not.toBeInTheDocument();
    expect(localStorage.getItem("tasker.todayLayout")).toBe("list");
  });

  it("restores a remembered list choice", () => {
    localStorage.setItem("tasker.todayLayout", "list");

    renderView();

    expect(screen.getByRole("button", { name: "Lista", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Aktywne zadania" })).toBeInTheDocument();
  });

  it("moves columns in both directions and restores their order after remount", async () => {
    const view = renderView();
    const user = userEvent.setup();
    const columnNames = () => screen.getAllByRole("region", { name: /Kategoria:/ }).map((column) => column.getAttribute("aria-label"));

    expect(screen.getByRole("button", { name: "Przesuń w lewo: Dom" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Przesuń w prawo: Praca" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Przesuń w lewo: Praca" }));
    expect(columnNames()).toEqual(["Kategoria: Praca", "Kategoria: Dom"]);

    view.unmount();
    renderView();
    expect(columnNames()).toEqual(["Kategoria: Praca", "Kategoria: Dom"]);
    await user.click(screen.getByRole("button", { name: "Przesuń w prawo: Praca" }));
    expect(columnNames()).toEqual(["Kategoria: Dom", "Kategoria: Praca"]);
  });

  it("keeps hidden category positions and appends new categories to saved order", () => {
    localStorage.setItem("tasker.todayColumnOrder", JSON.stringify(["cat-work", "cat-empty", "cat-deleted"]));
    renderView();
    expect(screen.getAllByRole("region", { name: /Kategoria:/ }).map((column) => column.getAttribute("aria-label")))
      .toEqual(["Kategoria: Praca", "Kategoria: Dom"]);
  });

  it.each(["{", "null", '[1, "cat-work"]'])("ignores invalid saved column order: %s", (value) => {
    localStorage.setItem("tasker.todayColumnOrder", value);
    renderView();
    expect(screen.getAllByRole("region", { name: /Kategoria:/ }).map((column) => column.getAttribute("aria-label")))
      .toEqual(["Kategoria: Dom", "Kategoria: Praca"]);
  });
});
