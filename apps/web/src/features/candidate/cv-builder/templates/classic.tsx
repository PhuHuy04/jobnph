import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { CV_FONT } from '../fonts';
import { bodySections, contactLines } from './format';
import { Entry, type TemplateProps } from './parts';

const s = StyleSheet.create({
  page: { fontFamily: CV_FONT, fontSize: 10, padding: 40, color: '#1e293b', lineHeight: 1.4 },
  name: { fontSize: 22, fontWeight: 700, textAlign: 'center' },
  role: { fontSize: 12, textAlign: 'center', color: '#475569', marginTop: 2 },
  contact: { fontSize: 9, textAlign: 'center', color: '#475569', marginTop: 6 },
  h: { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', borderBottomWidth: 1, borderBottomColor: '#1e293b', paddingBottom: 2, marginTop: 14, marginBottom: 6 },
  title: { fontWeight: 600 },
  subtitle: { fontStyle: 'italic', color: '#475569' },
  time: { fontSize: 9, color: '#64748b' },
  body: { marginTop: 2 },
});

/** Mẫu cổ điển: 1 cột, tiêu đề in hoa có gạch chân — hợp ngành truyền thống (kế toán, hành chính). */
export function ClassicTemplate({ data }: TemplateProps) {
  const b = bodySections(data);
  return (
    <Document title={`CV ${data.personal.fullName}`} author={data.personal.fullName} creator="JobNPH">
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{data.personal.fullName}</Text>
        {data.personal.title ? <Text style={s.role}>{data.personal.title}</Text> : null}
        <Text style={s.contact}>{contactLines(data).join('  •  ')}</Text>
        {data.objective ? (<><Text style={s.h}>Mục tiêu nghề nghiệp</Text><Text>{data.objective}</Text></>) : null}
        {b.experiences.length ? <Text style={s.h}>Kinh nghiệm làm việc</Text> : null}
        {b.experiences.map((e, i) => <Entry key={i} {...e} styles={s} />)}
        {b.educations.length ? <Text style={s.h}>Học vấn</Text> : null}
        {b.educations.map((e, i) => <Entry key={i} {...e} styles={s} />)}
        {data.skills.length ? (
          <>
            <Text style={s.h}>Kỹ năng</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {data.skills.map((k, i) => <Text key={i} style={{ width: '50%', marginBottom: 3 }}>• {k.name} — {k.level}/5</Text>)}
            </View>
          </>
        ) : null}
        {b.projects.length ? <Text style={s.h}>Dự án</Text> : null}
        {b.projects.map((e, i) => <Entry key={i} {...e} styles={s} />)}
      </Page>
    </Document>
  );
}
