import { Link, Text, View } from '@react-pdf/renderer';
import type { Style } from '@react-pdf/stylesheet';
import type { CvBuilderData } from '../schema';

export type TemplateProps = { data: CvBuilderData };

type EntryProps = { title: string; subtitle?: string; time?: string; body?: string; link?: string; styles: Record<'title' | 'subtitle' | 'time' | 'body', Style> };

/** 1 mục (kinh nghiệm / học vấn / dự án) dùng chung cho cả 3 mẫu, mỗi mẫu truyền style riêng. */
export function Entry({ title, subtitle, time, body, link, styles }: EntryProps) {
  return (
    <View style={{ marginBottom: 8 }} wrap={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.title}>{title}</Text>
        {time ? <Text style={styles.time}>{time}</Text> : null}
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {link ? <Link src={link} style={[styles.body, { color: '#2547d0' }]}>{link}</Link> : null}
    </View>
  );
}

