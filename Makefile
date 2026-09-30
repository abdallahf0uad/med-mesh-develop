SHELL := /bin/bash

AGENTCTL := ./scripts/agentctl.sh
NIX ?= 1

ifeq ($(NIX),1)
NIX_FLAG := --nix
else
NIX_FLAG :=
endif

.PHONY: help agent app test playwright logs status stop run

help:
	@echo "Available targets:"
	@echo "  agent        Start agent unit (interactive)"
	@echo "  app          Start app server unit"
	@echo "  test         Run tests in a transient unit"
	@echo "  playwright   Run Playwright tests in a transient unit"
	@echo "  logs         Follow logs for the app unit"
	@echo "  status       Show status for the app unit"
	@echo "  stop         Stop the app unit"
	@echo "  run CMD=...  Run an arbitrary command in a unit"
	@echo "  NIX=0        Disable nix wrapper"

agent:
	$(AGENTCTL) start -- --pty $(NIX_FLAG)

app:
	$(AGENTCTL) start -- --name=app --cmd="npm start" --port=EXPO:19000 $(NIX_FLAG)

test:
	$(AGENTCTL) run -- --name=test --cmd="npm test" $(NIX_FLAG)

playwright:
	$(AGENTCTL) run -- --name=playwright --cmd="npx playwright test" $(NIX_FLAG) --port=PW:9323

logs:
	$(AGENTCTL) logs -- --name=app

status:
	$(AGENTCTL) status -- --name=app

stop:
	$(AGENTCTL) stop -- --name=app

run:
	$(AGENTCTL) run -- --name=run --cmd="$(CMD)" $(NIX_FLAG)
