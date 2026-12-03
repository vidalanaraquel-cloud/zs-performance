import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { NOMES_AREA, type Cao, type Objetivo } from '../lib/tipos'
import { formatarData, numeroSemana, semanaAtual } from '../lib/datas'
import { FotoCao, Vazio } from '../componentes/Comuns'
import { IcAgility, IcAlvo, IcEvolucao, IcFitness } from '../componentes/Icones'

function saudacao() {
  const h = Number(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'
}

export default function Inicio() {
  const semana = semanaAtual()
  const [caes, setCaes] = useState<Cao[] | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[] | null>(null)

  useEffect(() => {
    supabase.from('caes').select('*').eq('ativo', true).order('criado_em').then(({ data }) => setCaes(data ?? []))
    supabase.from('objetivos').select('*').eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).limit(6).then(({ data }) => setObjetivos(data ?? []))
  }, [])

  const nomeCao = (id: string | null) => caes?.find((c) => c.id === id)?.nome

  return (
    <div className="pagina">
      <h1 className="titulo-pagina">{saudacao()}, Ana</h1>

      <section className="cartao semana">
        <div className="cabecalho-secao">
          <h2>Semana {numeroSemana(semana[0].iso)}</h2>
          <span className="detalhe">{formatarData(semana[0].iso)} – {formatarData(semana[6].iso)}</span>
        </div>
        <div className="dias">
          {semana.map((d) => (
            <div key={d.iso} className={`dia ${d.hoje ? 'hoje' : ''}`}>
              <span className="dia-nome">{d.dia}</span>
              <span className="dia-numero">{d.numero}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grelha-areas">
        <Link to="/agility" className="cartao area area-agility">
          <div className="area-icone"><IcAgility /></div>
          <div className="area-corpo">
            <h2>Agility</h2>
            {caes === null ? <p className="detalhe">…</p> : caes.length === 0 ? <p className="detalhe">Crie o perfil dos seus cães</p> : (
              <div className="area-caes">
                {caes.map((c) => (
                  <span key={c.id} className="mini-cao"><FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={40} /> {c.nome}</span>
                ))}
              </div>
            )}
          </div>
        </Link>
        <Link to="/fitness" className="cartao area area-fitness">
          <div className="area-icone"><IcFitness /></div>
          <div className="area-corpo"><h2>Fitness</h2><p className="detalhe">Planos e diário: em breve</p></div>
        </Link>
        <Link to="/evolucao" className="cartao area area-evolucao">
          <div className="area-icone"><IcEvolucao /></div>
          <div className="area-corpo"><h2>Balanço e evolução</h2><p className="detalhe">Balanços e gráficos: em breve</p></div>
        </Link>
      </div>

      <div className="grelha-painel">
        <section className="cartao painel">
          <div className="cabecalho-secao">
            <h2><IcAlvo tamanho={20} /> Objetivos atuais</h2>
            <Link to="/objetivos" className="link">Ver todos</Link>
          </div>
          {objetivos === null ? null : objetivos.length === 0 ? (
            <Vazio titulo="Sem objetivos ativos" acao={<Link to="/objetivos?novo=agility" className="botao botao-agility pequeno">Criar objetivo</Link>} />
          ) : (
            <ul className="lista-simples">
              {objetivos.map((o) => (
                <li key={o.id}>
                  <span className={`ponto fundo-${o.area === 'global' ? 'evolucao' : o.area}`} />
                  <span className="lista-texto"><strong>{o.titulo}</strong>
                    <span className="detalhe">{o.cao_id ? nomeCao(o.cao_id) ?? NOMES_AREA[o.area] : NOMES_AREA[o.area]}{o.data_alvo ? ` · até ${formatarData(o.data_alvo)}` : ''}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="cartao painel">
          <h2>Treinos planeados</h2>
          <Vazio titulo="Ainda sem treinos planeados para esta semana" texto="O planeamento chega na etapa 2." />
        </section>
        <section className="cartao painel">
          <h2>Treinos realizados</h2>
          <Vazio titulo="Ainda sem treinos registados" texto="O diário de treinos chega na etapa 2." />
        </section>
        <section className="cartao painel">
          <h2>Próximas competições</h2>
          <Vazio titulo="Sem competições marcadas" texto="O registo de competições chega na etapa 3." />
        </section>
        <section className="cartao painel largo">
          <h2>Atividade recente</h2>
          <Vazio titulo="Ainda não há atividade" texto="Aqui vai aparecer o resumo dos últimos treinos e sessões." />
        </section>
      </div>
    </div>
  )
}
