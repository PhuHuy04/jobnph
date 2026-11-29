import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { CV_FONT } from '../fonts';
import { bodySections, contactLines } from './format';
import { Entry, type TemplateProps } from './parts';

const s = StyleSheet.create({
  page: { fontFamily: CV_FONT, fontSize: 10, paddingVertical: 48, paddingHorizontal: 56, color: '#334155', lineHeight: 1.5 },
  name: { fontSize: 24, fontWeight: 600, color: '#0f172a' },
  role: { fontSize: 11, color: '#64748b' },
  contact: { fontSize: 9, color: '#64748b', marginTop: 8 },
  row: { flexDirection: 'row', marginTop: 16 },
  label: { width: 110, fontSize: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, color: '#94a3b8', paddingTop: 2 },
  content: { flex: 1 },
  title: { fontWeight: 600, color: '#0f172a' },
  subtitle: { color: '#64748b' },
  time: { fontSize: 9, color: '#94a3b8' },
  body: { marginTop: 2 },
});

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <View style={s.content}>{children}</View>
    </View>
  );
}

/** Mẫu tối giản: nhiều khoảng trắng, nhãn mục nhỏ bên trái — hợp ngành sáng tạo, công nghệ. */
export function MinimalTemplate({ data }: TemplateProps) {
  const b = bodySections(data);
  return (
    <Document title={`CV ${data.personal.fullName}`} author={data.personal.fullName} creator="JobNPH">
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{data.personal.fullName}</Text>
        {data.personal.title ? <Text style={s.role}>{data.personal.title}</Text> : null}
        <Text style={s.contact}>{contactLines(data).join('   ·   ')}</Text>
        {data.objective ? <Row label="Mục tiêu"><Text>{data.objective}</Text></Row> : null}
        {b.experiences.length ? <Row label="Kinh nghiệm">{b.experiences.map((e, i) => <Entry key={i} {...e} styles={s} />)}</Row> : null}
        {b.educations.length ? <Row label="Học vấn">{b.educations.map((e, i) => <Entry key={i} {...e} styles={s} />)}</Row> : null}
        {data.skills.length ? <Row label="Kỹ năng"><Text>{data.skills.map((k) => `${k.name} (${k.level}/5)`).join(', ')}</Text></Row> : null}
        {b.projects.length ? <Row label="Dự án">{b.projects.map((e, i) => <Entry key={i} {...e} styles={s} />)}</Row> : null}
      </Page>
    </Document>
  );
}
