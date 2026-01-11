CREATE OR REPLACE FUNCTION public.check_column_precision(p_table_name TEXT, p_column_name TEXT)
RETURNS TABLE (data_type TEXT, numeric_precision INTEGER, numeric_scale INTEGER) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.data_type::TEXT, 
        c.numeric_precision::INTEGER, 
        c.numeric_scale::INTEGER
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = p_table_name
      AND c.column_name = p_column_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
