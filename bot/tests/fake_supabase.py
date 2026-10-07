"""Fluent fake for the Supabase Python client used by the handler tests.

The real client is a chainable query builder (``table().select().eq().single()``)
whose terminal call is ``execute()``. Patching it with a bare ``MagicMock``
leaves every intermediate step returning an auto-generated mock, so assertions
about the rendered output silently depend on mock plumbing instead of the
behaviour under test. This fake keeps the same fluent surface, records every
call, and resolves the final result through a small handler table.
"""

from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple, Union

Row = Dict[str, Any]
Handler = Callable[..., Union[Any, Tuple[Any, Any]]]


class FakeResponse:
    """Mirrors ``postgrest``'s ``APIResponse`` surface used by the handlers."""

    def __init__(self, data: Any = None, count: Optional[int] = None, error: Any = None):
        self.data = data
        self.count = count
        self.error = error


class FakeQuery:
    """Chainable builder that records calls and resolves via a handler table."""

    def __init__(self, client: "FakeSupabase", name: str, is_rpc: bool = False):
        self._client = client
        self.name = name
        self.is_rpc = is_rpc
        self.op = "rpc" if is_rpc else "select"
        self.projection: Any = "*"
        self.payload: Any = None
        self.filters: Dict[str, Any] = {}
        self.order_by: Optional[str] = None
        self.order_desc = False
        self.limit_by: Optional[int] = None
        self.single_row = False
        self.count_mode: Any = None
        self.history: List[Tuple[str, tuple, dict]] = []

    def _record(self, method: str, args: tuple, kwargs: dict) -> "FakeQuery":
        self.history.append((method, args, kwargs))
        return self

    # -- explicit fluent methods -----------------------------------------
    def select(self, *args: Any, **kwargs: Any) -> "FakeQuery":
        self._record("select", args, kwargs)
        self.op = "select"
        if args:
            self.projection = args[0]
        if "count" in kwargs:
            self.count_mode = kwargs["count"]
        return self

    def insert(self, payload: Any, **kwargs: Any) -> "FakeQuery":
        self._record("insert", (payload,), kwargs)
        self.op, self.payload = "insert", payload
        return self

    def upsert(self, payload: Any, **kwargs: Any) -> "FakeQuery":
        self._record("upsert", (payload,), kwargs)
        self.op, self.payload = "upsert", payload
        return self

    def update(self, payload: Any, **kwargs: Any) -> "FakeQuery":
        self._record("update", (payload,), kwargs)
        self.op, self.payload = "update", payload
        return self

    def delete(self, **kwargs: Any) -> "FakeQuery":
        self._record("delete", (), kwargs)
        self.op = "delete"
        return self

    # -- remaining builder surface ---------------------------------------
    def __getattr__(self, item: str):
        if item.startswith("__"):
            raise AttributeError(item)

        def method(*args: Any, **kwargs: Any) -> FakeQuery:
            self._record(item, args, kwargs)
            if item in {"eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is_", "in_"}:
                if len(args) > 1:
                    self.filters[args[0]] = args[1]
                elif len(args) == 1:
                    self.filters[args[0]] = None
            elif item == "order":
                self.order_by = args[0] if args else None
                self.order_desc = bool(kwargs.get("desc"))
            elif item == "limit":
                self.limit_by = args[0] if args else None
            elif item in {"single", "maybe_single"}:
                self.single_row = True
            elif item == "contains":
                if args:
                    self.filters[f"contains:{args[0]}"] = True
            return self

        return method

    # -- terminal ---------------------------------------------------------
    def execute(self) -> FakeResponse:
        self._client.calls.append(self)
        handler = self._client.handlers.get(self.name)
        raw = handler(self) if handler is not None else None

        if isinstance(raw, FakeResponse):
            response = raw
        elif isinstance(raw, tuple):
            response = FakeResponse(data=raw[0], count=raw[1])
        else:
            response = FakeResponse(data=raw)

        if self.single_row and isinstance(response.data, list):
            response.data = response.data[0] if response.data else None
        if self.count_mode is None:
            response.count = None
        return response

    # -- assertions helpers ------------------------------------------------
    @property
    def methods(self) -> List[str]:
        return [step[0] for step in self.history]

    def last(self, method: str) -> Optional[Tuple[tuple, dict]]:
        for step in reversed(self.history):
            if step[0] == method:
                return step[1], step[2]
        return None


class FakeFunctions:
    def __init__(self, client: "FakeSupabase"):
        self._client = client

    def invoke(self, name: str, **kwargs: Any) -> FakeResponse:
        self._client.function_calls.append((name, kwargs))
        handler = self._client.handlers.get(f"function:{name}")
        raw = handler(name, kwargs) if handler is not None else {"success": True}
        if isinstance(raw, FakeResponse):
            return raw
        if isinstance(raw, tuple):
            return FakeResponse(data=raw[0], count=raw[1])
        return FakeResponse(data=raw)


class FakeSupabase:
    """Drop-in replacement for ``handlers.<module>.supabase``."""

    def __init__(self, handlers: Optional[Dict[str, Handler]] = None):
        self.handlers = handlers or {}
        self.calls: List[FakeQuery] = []
        self.rpc_calls: List[Tuple[str, Any]] = []
        self.function_calls: List[Tuple[str, Any]] = []
        self.functions = FakeFunctions(self)

    def table(self, name: str) -> FakeQuery:
        return FakeQuery(self, name)

    def rpc(self, name: str, args: Any = None) -> FakeQuery:
        self.rpc_calls.append((name, args))
        query = FakeQuery(self, name, is_rpc=True)
        query.payload = args
        return query

    # -- assertion helpers -------------------------------------------------
    def tables(self, name: str) -> List[FakeQuery]:
        return [c for c in self.calls if not c.is_rpc and c.name == name]

    def was_called(self, name: str) -> bool:
        return bool(self.tables(name))

    def writes(self) -> List[FakeQuery]:
        return [c for c in self.calls if c.op in {"insert", "update", "upsert", "delete"}]


def rows(*data: Row) -> Handler:
    """Build a handler returning a fixed list of rows."""

    def _handler(_query: FakeQuery) -> List[Row]:
        return list(data)

    return _handler


def optional(row: Optional[Row]) -> Handler:
    """Build a handler returning a single (possibly missing) row."""

    def _handler(_query: FakeQuery) -> Any:
        return row

    return _handler


def counted(count: int, data: Any = None) -> Handler:
    """Build a handler returning a payload plus a ``count``."""

    def _handler(_query: FakeQuery) -> Tuple[Any, int]:
        return data, count

    return _handler
