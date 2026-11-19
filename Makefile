# 本地命令（Mac，不需要 GPU）。一条命令一件事。
# 集群上不用 Makefile：入口是 scripts/cluster/*.sh，命令见 AgenticRL_AIS_Usage.md。
ENV ?= agenticrl
PY ?= python

.PHONY: env test site

env:   ## 建本地 conda 环境（Python 3.11，和集群一致）并装本包；已存在就只更新本包
	@conda env list | grep -qE '^$(ENV) ' || conda create -y -n $(ENV) python=3.11
	conda run -n $(ENV) python -m pip install -e ".[dev]"
	@echo "conda activate $(ENV) 之后再跑 make test"

test:  ## 单元测试（CPU 即可）
	$(PY) -m pytest -q

site:  ## 构建阅读站到 site/dist/（先重建离线读本）；发布方式见 site/README.md
	$(PY) scripts/survey/build.py
	$(PY) scripts/site/build.py
