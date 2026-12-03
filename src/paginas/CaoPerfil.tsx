import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao, Objetivo } from '../lib/tipos'
import { formatarData, idade } from '../lib/datas'
import { Carregando, Erro, FotoCao, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { IcEditar, IcVoltar } from '../componentes/Icones'

export default function CaoPerfil() {
  const { id } = useParams()
  const [cao, setCao] = useState<Cao | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[]>([])
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCao(data)
    })
    supabase.from('objetivos').select('*').eq('cao_id', id!).eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).then(({ data }) => setObjetivos(data ?? []))
  }, [id])

  if (erro) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!cao) return <div className="pagina"><Carregando /></div>

  const dados = [
    ['Raça', cao.raca],
    ['Nascimento', cao.data_nascimento ? `${formatarData(cao.data_nascimento)} (${idade(cao.data_nascimento)})` : null],
    ['Grau', cao.grau_competicao],
  ].filter(([, v]) => v)

  return (
    <div className="pagina">
      <Link to="/agility" className="voltar"><IcVoltar tamanho={18} /> Agility</Link>
      <div className="perfil-topo cartao" style={{ borderTopColor: cao.cor_calendario }}>
        <FotoCao caminho={cao.foto_caminho} nome={cao.nome} tamanho={140} />
        <div className="perfil-info">
          <h1 style={{ color: cao.cor_calendario }}>{cao.nome}</h1>
          {!cao.ativo && <span className="etiqueta cinza">Inativo</span>}
          <dl>
            {dados.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {cao.notas && <p className="notas">{cao.notas}</p>}
          <LinkBotao para={`/agility/${cao.id}/editar`} cor="secundario"><IcEditar tamanho={16} /> Editar perfil</LinkBotao>
        </div>
      </div>

      <section className="secao">
        <div className="cabecalho-secao">
          <h2>Objetivos ativos</h2>
          <Link to={`/objetivos?novo=agility&cao=${cao.id}`} className="link">+ Novo objetivo</Link>
        </div>
        {objetivos.length === 0 ? <Vazio titulo={`Sem objetivos ativos para ${cao.nome}`} /> : (
          <ul className="lista-objetivos">
            {objetivos.map((o) => (
              <li key={o.id} className="cartao objetivo"><strong>{o.titulo}</strong>{o.data_alvo && <span className="detalhe">até {formatarData(o.data_alvo)}</span>}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="grelha-reservada">
        {['Planeamento semanal', 'Diário de treinos', 'Competições', 'Evolução'].map((t, i) => (
          <div key={t} className="cartao reservado">
            <h3>{t}</h3>
            <p className="detalhe">Chega na etapa {[2, 2, 3, 6][i]}.</p>
          </div>
        ))}
      </div>
    </div>
  )
}
