import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { CV_FONT } from '../fonts';
import { bodySections, contactLines } from './format';
import { Entry, type TemplateProps } from './parts';

const BRAND = '#1c3a9e';
const s = StyleSheet.create({
  page: { fontFamily: CV_FONT, fontSize: 10, flexDirection: 'row', color: '#1e293b', lineHeight: 1.4 },
  side: { width: '34%', backgroundColor: BRAND, color: '#ffffff', padding: 24 },
  main: { width: '66%', padding: 28 },
  name: { fontSize: 20, fontWeight: 700, lineHeight: 1.2 },
  role: { fontSize: 11, marginTop: 4, color: '#c7d2fe' },
  sideH: { fontSize: 10, fontWeight: 700, textTransform: 'uppercase', marginTop: 18, marginBottom: 6, color: '#fdba74' },
  h: { fontSize: 12, fontWeight: 700, color: BRAND, marginBottom: 6, marginTop: 12 },
  title: { fontWeight: 600 },
  subtitle: { color: '#475569' },
  time: { fontSize: 9, color: '#64748b' },
  body: { marginTop: 2 },
});

/** Mẫu hiện đại: cột trái màu thương hiệu (liên hệ, kỹ năng có thanh mức độ), cột phải nội dung chính. */
export function ModernTemplate({ data }: TemplateProps) {
  const b = bodySections(data);
  return (
    <Document title={`CV ${data.personal.fullName}`} author={data.personal.fullName} creator="JobNPH">
      <Page size="A4" style={s.page}>
        <View style={s.side}>
          <Text style={s.name}>{data.personal.fullName}</Text>
          {data.personal.title ? <Text style={s.role}>{data.personal.title}</Text> : null}
          <Text style={s.sideH}>Liên hệ</Text>
          {contactLines(data).map((c, i) => <Text key={i} style={{ fontSize: 9, marginBottom: 3 }}>{c}</Text>)}
          {data.skills.length ? <Text style={s.sideH}>Kỹ năng</Text> : null}
          {data.skills.map((k, i) => (
            <View key={i} style={{ marginBottom: 6 }}>
              <Text style={{ fontSize: 9 }}>{k.name}</Text>
              <View style={{ height: 4, backgroundColor: '#3b5bc4', borderRadius: 2, marginTop: 2 }}>
                <View style={{ height: 4, width: `${k.level * 20}%`, backgroundColor: '#fdba74', borderRadius: 2 }} />
              </View>
            </View>
          ))}
        </View>
        <View style={s.main}>
          {data.objective ? (<><Text style={[s.h, { marginTop: 0 }]}>Mục tiêu nghề nghiệp</Text><Text>{data.objective}</Text></>) : null}
          {b.experiences.length ? <Text style={s.h}>Kinh nghiệm làm việc</Text> : null}
          {b.experiences.map((e, i) => <Entry key={i} {...e} styles={s} />)}
          {b.educations.length ? <Text style={s.h}>Học vấn</Text> : null}
          {b.educations.map((e, i) => <Entry key={i} {...e} styles={s} />)}
          {b.projects.length ? <Text style={s.h}>Dự án</Text> : null}
          {b.projects.map((e, i) => <Entry key={i} {...e} styles={s} />)}
        </View>
      </Page>
    </Document>
  );
}
